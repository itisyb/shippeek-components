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

  @property({ type: Boolean })
  demo = false;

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
      font-family: var(--sp-font, Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif);
      color: var(--sp-color-text-primary, #303030);
      -webkit-font-smoothing: antialiased;
    }

    .card {
      background: var(--sp-color-bg, #ffffff);
      border: 1px solid var(--sp-color-border, #e3e3e3);
      border-radius: var(--sp-radius, 12px);
      box-shadow: 0 1px 0 rgba(0, 0, 0, 0.05);
      overflow: hidden;
    }

    .card-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 16px 20px;
      border-bottom: 1px solid var(--sp-color-border, #ebebeb);
    }

    .header-left {
      display: flex;
      flex-direction: column;
      gap: 2px;
    }

    .tracking-label {
      font-size: 12px;
      font-weight: 450;
      color: var(--sp-color-text-secondary, #616161);
    }

    .tracking-number {
      font-size: 14px;
      font-weight: 650;
      font-variant-numeric: tabular-nums;
      letter-spacing: -0.1px;
    }

    /* Polaris badges */
    .badge {
      display: inline-flex;
      align-items: center;
      padding: 2px 8px;
      border-radius: 6px;
      font-size: 12px;
      font-weight: 550;
      line-height: 16px;
      white-space: nowrap;
    }

    .badge-pending {
      background: #f1f1f1;
      color: #616161;
    }

    .badge-in-transit {
      background: #d5ebff;
      color: #003a5a;
    }

    .badge-delivered {
      background: #affebf;
      color: #014b40;
    }

    .badge-exception {
      background: #fed1d7;
      color: #8e0b21;
    }

    /* Timeline */
    .timeline {
      padding: 16px 20px;
      position: relative;
    }

    .timeline-event {
      display: flex;
      gap: 12px;
      position: relative;
      padding-left: 16px;
      padding-bottom: 24px;
    }

    .timeline-event:last-child {
      padding-bottom: 0;
    }

    /* Continuous vertical line — runs from first dot to last dot */
    .timeline-event:not(:last-child)::before {
      content: '';
      position: absolute;
      left: 4px;
      top: 14px;
      bottom: 0;
      width: 2px;
      background: #d9d9d9;
    }

    .timeline-dot {
      position: absolute;
      left: 0;
      top: 4px;
      width: 10px;
      height: 10px;
      border-radius: 50%;
      background: #c4c4c4;
      z-index: 1;
    }

    .timeline-event:first-child .timeline-dot {
      background: #303030;
      box-shadow: 0 0 0 3px rgba(48, 48, 48, 0.12);
    }

    .event-content {
      min-width: 0;
      flex: 1;
    }

    .event-summary {
      font-size: 13px;
      font-weight: 550;
      color: var(--sp-color-text-primary, #303030);
      margin-bottom: 2px;
      line-height: 1.4;
    }

    .timeline-event:first-child .event-summary {
      font-weight: 650;
    }

    .event-meta {
      display: flex;
      gap: 8px;
      font-size: 12px;
      color: var(--sp-color-text-secondary, #616161);
      line-height: 1.4;
    }

    .event-meta-sep {
      color: #c4c4c4;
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
      height: 12px;
      background: #f1f1f1;
      border-radius: 6px;
      animation: pulse 1.5s ease-in-out infinite;
    }

    .skeleton-line-short { width: 100px; }
    .skeleton-line-medium { width: 180px; }

    .skeleton-line-badge {
      width: 72px;
      height: 20px;
      border-radius: 6px;
    }

    .skeleton-event {
      display: flex;
      gap: 12px;
      margin-bottom: 18px;
    }

    .skeleton-dot {
      width: 10px;
      height: 10px;
      border-radius: 50%;
      background: #f1f1f1;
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
      width: 40px;
      height: 40px;
      border-radius: 10px;
      background: #fed1d7;
      display: grid;
      place-items: center;
      font-size: 18px;
      color: #8e0b21;
      font-weight: 700;
    }

    .error-message {
      font-size: 13px;
      color: var(--sp-color-text-secondary, #616161);
      max-width: 280px;
      line-height: 1.5;
    }

    .retry-btn {
      padding: 6px 12px;
      background: #303030;
      color: #ffffff;
      border: none;
      border-radius: 8px;
      font-size: 13px;
      font-weight: 600;
      cursor: pointer;
      font-family: inherit;
      transition: background 0.1s;
    }

    .retry-btn:hover { background: #1a1a1a; }
    .retry-btn:active { background: #111; }

    /* Missing config */
    .config-error {
      padding: 20px;
      text-align: center;
      font-size: 13px;
      color: var(--sp-color-text-secondary, #616161);
      line-height: 1.5;
    }

    .config-error code {
      font-size: 12px;
      background: #f1f1f1;
      padding: 1px 5px;
      border-radius: 4px;
      font-family: 'SF Mono', Menlo, monospace;
    }

    .empty-state {
      padding: 32px 20px;
      text-align: center;
      color: var(--sp-color-text-secondary, #616161);
      font-size: 13px;
    }
  `;

  connectedCallback() {
    super.connectedCallback();
    if (this.demo) {
      this._loadDemoData();
      return;
    }
    if (this.apiKey && this.trackingNumber && this.carrier) {
      this._fetchTracking();
    }
  }

  private _loadDemoData() {
    this.trackingNumber = this.trackingNumber || '794644790138';
    this.carrier = this.carrier || 'fedex';
    this._status = 'In Transit';
    this._events = [
      {
        createdDate: '2026-03-02',
        eventDate: '2026-03-02',
        eventTime: '14:32:00',
        eventType: 'In Transit',
        summary: 'In transit — arrived at FedEx facility',
        geoCode: 'Memphis, TN',
      },
      {
        createdDate: '2026-03-02',
        eventDate: '2026-03-02',
        eventTime: '06:15:00',
        eventType: 'Departed',
        summary: 'Departed FedEx origin facility',
        geoCode: 'Los Angeles, CA',
      },
      {
        createdDate: '2026-03-01',
        eventDate: '2026-03-01',
        eventTime: '18:47:00',
        eventType: 'Picked Up',
        summary: 'Picked up',
        geoCode: 'Los Angeles, CA',
      },
      {
        createdDate: '2026-03-01',
        eventDate: '2026-03-01',
        eventTime: '09:00:00',
        eventType: 'Label Created',
        summary: 'Shipment information sent to FedEx',
        geoCode: 'Los Angeles, CA',
      },
    ];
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
    if (!this.demo && !this.apiKey) {
      return html`
        <div class="card">
          <div class="config-error">API key required. Set the <code>api-key</code> attribute.</div>
        </div>
      `;
    }

    if (!this.demo && (!this.trackingNumber || !this.carrier)) {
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
            (event) => html`
              <div class="timeline-event">
                <div class="timeline-dot"></div>
                <div class="event-content">
                  <div class="event-summary">${event.summary || event.eventType}</div>
                  <div class="event-meta">
                    <span>${this._formatDate(event.eventDate, event.eventTime)}</span>
                    ${event.geoCode
                      ? html`<span class="event-meta-sep">&middot;</span><span>${event.geoCode}</span>`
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
