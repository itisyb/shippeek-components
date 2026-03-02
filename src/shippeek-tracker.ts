import { LitElement, html, css, nothing } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';

export interface ShippeekTrackingEvent {
  createdDate: string;
  eventDate: string;
  eventTime: string;
  eventType: string;
  summary: string;
  geoCode?: string;
}

type TrackerStatus = 'Pending' | 'In Transit' | 'Delivered' | 'Exception';

@customElement('shippeek-tracker')
export class ShippeekTracker extends LitElement {
  @property({ attribute: 'tracking-number' })
  trackingNumber = '';

  @property()
  carrier = '';

  @property({ attribute: 'api-key' })
  apiKey = '';

  @property({ attribute: 'api-url' })
  apiUrl = 'https://api.shippeek.com';

  @state()
  private _events: ShippeekTrackingEvent[] = [];

  @state()
  private _loading = false;

  @state()
  private _error = '';

  @state()
  private _status: TrackerStatus = 'Pending';

  private _abortController: AbortController | null = null;

  static styles = css`
    :host {
      display: block;
      font-family: var(--sp-font, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif);
      color: var(--sp-color-text-primary, #202223);
    }

    .card {
      background: var(--sp-color-bg, #ffffff);
      border: 1px solid var(--sp-color-border, #e1e3e5);
      border-radius: var(--sp-radius, 8px);
      box-shadow: 0 1px 3px rgba(0, 0, 0, 0.08);
      overflow: hidden;
    }

    .card-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 20px;
      border-bottom: 1px solid var(--sp-color-border, #e1e3e5);
    }

    .header-left {
      display: flex;
      flex-direction: column;
      gap: 4px;
    }

    .tracking-label {
      font-size: 12px;
      font-weight: 500;
      color: var(--sp-color-text-secondary, #6d7175);
      text-transform: uppercase;
      letter-spacing: 0.5px;
    }

    .tracking-number {
      font-size: 16px;
      font-weight: 600;
      font-variant-numeric: tabular-nums;
    }

    .badge {
      display: inline-flex;
      align-items: center;
      padding: 4px 12px;
      border-radius: 12px;
      font-size: 13px;
      font-weight: 600;
    }

    .badge-pending {
      background: var(--sp-color-surface, #f6f6f7);
      color: var(--sp-color-text-secondary, #6d7175);
    }

    .badge-in-transit {
      background: rgba(44, 110, 203, 0.1);
      color: var(--sp-color-accent, #2c6ecb);
    }

    .badge-delivered {
      background: rgba(0, 128, 96, 0.1);
      color: var(--sp-color-success, #008060);
    }

    .badge-exception {
      background: rgba(216, 44, 13, 0.1);
      color: var(--sp-color-error, #d82c0d);
    }

    .timeline {
      padding: 20px;
    }

    .timeline-event {
      display: flex;
      gap: 16px;
      position: relative;
    }

    .timeline-event:not(:last-child) {
      padding-bottom: 24px;
    }

    .timeline-line {
      display: flex;
      flex-direction: column;
      align-items: center;
      flex-shrink: 0;
      width: 20px;
    }

    .timeline-dot {
      width: 12px;
      height: 12px;
      border-radius: 50%;
      background: var(--sp-color-border, #e1e3e5);
      border: 2px solid var(--sp-color-bg, #ffffff);
      box-shadow: 0 0 0 2px var(--sp-color-border, #e1e3e5);
      flex-shrink: 0;
      z-index: 1;
    }

    .timeline-event:first-child .timeline-dot {
      background: var(--sp-color-accent, #2c6ecb);
      box-shadow: 0 0 0 2px var(--sp-color-accent, #2c6ecb);
    }

    .timeline-connector {
      width: 2px;
      flex-grow: 1;
      background: var(--sp-color-border, #e1e3e5);
      margin-top: 4px;
    }

    .event-content {
      flex-grow: 1;
      padding-top: 0;
    }

    .event-summary {
      font-size: 14px;
      font-weight: 500;
      color: var(--sp-color-text-primary, #202223);
      margin-bottom: 4px;
    }

    .timeline-event:first-child .event-summary {
      font-weight: 600;
    }

    .event-meta {
      display: flex;
      gap: 12px;
      font-size: 13px;
      color: var(--sp-color-text-secondary, #6d7175);
    }

    .event-location {
      display: flex;
      align-items: center;
      gap: 4px;
    }

    /* Loading skeleton */
    .skeleton {
      padding: 20px;
    }

    .skeleton-header {
      display: flex;
      justify-content: space-between;
      margin-bottom: 24px;
    }

    .skeleton-line {
      height: 14px;
      background: var(--sp-color-surface, #f6f6f7);
      border-radius: 4px;
      animation: pulse 1.5s ease-in-out infinite;
    }

    .skeleton-line-short {
      width: 120px;
    }

    .skeleton-line-medium {
      width: 200px;
    }

    .skeleton-line-badge {
      width: 80px;
      height: 24px;
      border-radius: 12px;
    }

    .skeleton-event {
      display: flex;
      gap: 16px;
      margin-bottom: 20px;
    }

    .skeleton-dot {
      width: 12px;
      height: 12px;
      border-radius: 50%;
      background: var(--sp-color-surface, #f6f6f7);
      flex-shrink: 0;
      animation: pulse 1.5s ease-in-out infinite;
    }

    .skeleton-content {
      display: flex;
      flex-direction: column;
      gap: 6px;
      flex-grow: 1;
    }

    @keyframes pulse {
      0%, 100% { opacity: 1; }
      50% { opacity: 0.4; }
    }

    /* Error state */
    .error-state {
      padding: 32px 20px;
      text-align: center;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 12px;
    }

    .error-icon {
      width: 48px;
      height: 48px;
      border-radius: 50%;
      background: rgba(216, 44, 13, 0.1);
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 24px;
    }

    .error-message {
      font-size: 14px;
      color: var(--sp-color-text-secondary, #6d7175);
      max-width: 300px;
    }

    .retry-btn {
      padding: 8px 16px;
      background: var(--sp-color-accent, #2c6ecb);
      color: #ffffff;
      border: none;
      border-radius: var(--sp-radius, 8px);
      font-size: 14px;
      font-weight: 500;
      cursor: pointer;
      font-family: inherit;
      transition: opacity 0.15s;
    }

    .retry-btn:hover {
      opacity: 0.9;
    }

    /* Missing config */
    .config-error {
      padding: 20px;
      text-align: center;
      font-size: 14px;
      color: var(--sp-color-text-secondary, #6d7175);
    }

    .empty-state {
      padding: 32px 20px;
      text-align: center;
      color: var(--sp-color-text-secondary, #6d7175);
      font-size: 14px;
    }
  `;

  connectedCallback() {
    super.connectedCallback();
    if (this.apiKey && this.trackingNumber && this.carrier) {
      this._fetchTracking();
    }
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this._abortController?.abort();
  }

  willUpdate(changed: Map<string, unknown>) {
    if (
      (changed.has('trackingNumber') || changed.has('carrier') || changed.has('apiKey')) &&
      this.apiKey &&
      this.trackingNumber &&
      this.carrier
    ) {
      this._fetchTracking();
    }
  }

  private async _fetchTracking() {
    this._abortController?.abort();
    this._abortController = new AbortController();

    this._loading = true;
    this._error = '';
    this._events = [];

    try {
      const url = `${this.apiUrl}/track/${encodeURIComponent(this.trackingNumber)}?carrier=${encodeURIComponent(this.carrier)}`;
      const res = await fetch(url, {
        headers: { Authorization: `Bearer ${this.apiKey}` },
        signal: this._abortController.signal,
      });

      if (!res.ok) {
        const body = await res.text().catch(() => '');
        throw new Error(body || `HTTP ${res.status}`);
      }

      const data: ShippeekTrackingEvent[] = await res.json();
      this._events = data;
      this._status = this._deriveStatus(data);
    } catch (err: unknown) {
      if (err instanceof Error && err.name === 'AbortError') return;
      this._error = err instanceof Error ? err.message : 'Failed to fetch tracking data';
    } finally {
      this._loading = false;
    }
  }

  private _deriveStatus(events: ShippeekTrackingEvent[]): TrackerStatus {
    if (!events.length) return 'Pending';

    const latest = events[0];
    const type = latest.eventType?.toLowerCase() || '';
    const summary = latest.summary?.toLowerCase() || '';

    if (type.includes('deliver') || summary.includes('deliver')) return 'Delivered';
    if (type.includes('exception') || type.includes('delay') || summary.includes('exception'))
      return 'Exception';
    if (
      type.includes('transit') ||
      type.includes('depart') ||
      type.includes('arriv') ||
      type.includes('pickup') ||
      summary.includes('in transit') ||
      summary.includes('picked up')
    )
      return 'In Transit';

    return 'In Transit';
  }

  private _formatDate(eventDate: string, eventTime: string): string {
    if (!eventDate) return '';
    try {
      const dateStr = eventTime ? `${eventDate}T${eventTime}` : eventDate;
      const d = new Date(dateStr);
      if (isNaN(d.getTime())) return eventDate;
      return d.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        ...(eventTime ? { hour: 'numeric', minute: '2-digit' } : {}),
      });
    } catch {
      return eventDate;
    }
  }

  private _badgeClass(): string {
    switch (this._status) {
      case 'Delivered': return 'badge badge-delivered';
      case 'In Transit': return 'badge badge-in-transit';
      case 'Exception': return 'badge badge-exception';
      default: return 'badge badge-pending';
    }
  }

  render() {
    if (!this.apiKey) {
      return html`
        <div class="card">
          <div class="config-error">API key required. Set the <code>api-key</code> attribute.</div>
        </div>
      `;
    }

    if (!this.trackingNumber || !this.carrier) {
      return html`
        <div class="card">
          <div class="config-error">
            Set <code>tracking-number</code> and <code>carrier</code> attributes to track a shipment.
          </div>
        </div>
      `;
    }

    if (this._loading) {
      return html`
        <div class="card">
          <div class="skeleton">
            <div class="skeleton-header">
              <div>
                <div class="skeleton-line skeleton-line-short" style="margin-bottom: 8px"></div>
                <div class="skeleton-line skeleton-line-medium"></div>
              </div>
              <div class="skeleton-line skeleton-line-badge"></div>
            </div>
            ${[1, 2, 3].map(
              () => html`
                <div class="skeleton-event">
                  <div class="skeleton-dot"></div>
                  <div class="skeleton-content">
                    <div class="skeleton-line skeleton-line-medium"></div>
                    <div class="skeleton-line skeleton-line-short"></div>
                  </div>
                </div>
              `
            )}
          </div>
        </div>
      `;
    }

    if (this._error) {
      return html`
        <div class="card">
          <div class="error-state">
            <div class="error-icon">!</div>
            <div class="error-message">${this._error}</div>
            <button class="retry-btn" @click=${this._fetchTracking}>Retry</button>
          </div>
        </div>
      `;
    }

    if (!this._events.length) {
      return html`
        <div class="card">
          <div class="card-header">
            <div class="header-left">
              <span class="tracking-label">Tracking</span>
              <span class="tracking-number">${this.trackingNumber}</span>
            </div>
            <span class="${this._badgeClass()}">${this._status}</span>
          </div>
          <div class="empty-state">No tracking events available yet.</div>
        </div>
      `;
    }

    return html`
      <div class="card">
        <div class="card-header">
          <div class="header-left">
            <span class="tracking-label">Tracking</span>
            <span class="tracking-number">${this.trackingNumber}</span>
          </div>
          <span class="${this._badgeClass()}">${this._status}</span>
        </div>

        <div class="timeline">
          ${this._events.map(
            (event, i) => html`
              <div class="timeline-event">
                <div class="timeline-line">
                  <div class="timeline-dot"></div>
                  ${i < this._events.length - 1
                    ? html`<div class="timeline-connector"></div>`
                    : nothing}
                </div>
                <div class="event-content">
                  <div class="event-summary">${event.summary || event.eventType}</div>
                  <div class="event-meta">
                    <span>${this._formatDate(event.eventDate, event.eventTime)}</span>
                    ${event.geoCode
                      ? html`<span class="event-location">${event.geoCode}</span>`
                      : nothing}
                  </div>
                </div>
              </div>
            `
          )}
        </div>
      </div>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'shippeek-tracker': ShippeekTracker;
  }
}
