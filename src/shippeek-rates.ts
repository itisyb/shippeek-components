import { LitElement, html, css, nothing } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';

export interface CarrierRate {
  ref: string;
  status: 'ok' | 'error';
  total: number;
  days: number | null;
  serviceType: string;
  serviceDescription: string;
  carrier: string;
  carrierCode: string;
  charges: { name: string; amount: number; code: string; providerDetail: string }[];
  mode: string;
  paymentTerms: string;
  currency?: string;
  guaranteedService?: boolean;
  daysPlus?: boolean;
  id: string;
  error?: string;
}

interface ShippeekResponse {
  id: string;
  refId?: string;
  rates: CarrierRate[];
}

type SortField = 'price' | 'transit';
type SortDir = 'asc' | 'desc';

@customElement('shippeek-rates')
export class ShippeekRates extends LitElement {
  @property({ attribute: 'api-key' })
  apiKey = '';

  @property({ attribute: 'api-url' })
  apiUrl = 'https://api.shippeek.com';

  @property()
  mode: 'ltl' | 'parcel' = 'ltl';

  @property({ attribute: 'request-json' })
  requestJson = '';

  @state()
  private _rates: CarrierRate[] = [];

  @state()
  private _loading = false;

  @state()
  private _error = '';

  @state()
  private _selectedId = '';

  @state()
  private _sortField: SortField = 'price';

  @state()
  private _sortDir: SortDir = 'asc';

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
      padding: 16px 20px;
      border-bottom: 1px solid var(--sp-color-border, #e1e3e5);
    }

    .card-title {
      font-size: 16px;
      font-weight: 600;
    }

    .rate-count {
      font-size: 13px;
      color: var(--sp-color-text-secondary, #6d7175);
    }

    /* Table */
    .table-wrapper {
      overflow-x: auto;
    }

    table {
      width: 100%;
      border-collapse: collapse;
    }

    thead {
      background: var(--sp-color-surface, #f6f6f7);
    }

    th {
      padding: 10px 16px;
      text-align: left;
      font-size: 12px;
      font-weight: 600;
      color: var(--sp-color-text-secondary, #6d7175);
      text-transform: uppercase;
      letter-spacing: 0.5px;
      white-space: nowrap;
      border-bottom: 1px solid var(--sp-color-border, #e1e3e5);
    }

    th.sortable {
      cursor: pointer;
      user-select: none;
    }

    th.sortable:hover {
      color: var(--sp-color-text-primary, #202223);
    }

    .sort-arrow {
      display: inline-block;
      margin-left: 4px;
      font-size: 10px;
    }

    td {
      padding: 14px 16px;
      font-size: 14px;
      border-bottom: 1px solid var(--sp-color-border, #e1e3e5);
      vertical-align: middle;
    }

    tr:last-child td {
      border-bottom: none;
    }

    tr.data-row {
      cursor: pointer;
      transition: background 0.1s;
    }

    tr.data-row:hover {
      background: var(--sp-color-surface, #f6f6f7);
    }

    tr.data-row.selected {
      background: rgba(44, 110, 203, 0.06);
    }

    tr.data-row:nth-child(even) {
      background: rgba(246, 246, 247, 0.5);
    }

    tr.data-row:nth-child(even):hover {
      background: var(--sp-color-surface, #f6f6f7);
    }

    tr.data-row.selected:nth-child(even) {
      background: rgba(44, 110, 203, 0.06);
    }

    .carrier-cell {
      display: flex;
      flex-direction: column;
      gap: 2px;
    }

    .carrier-name {
      font-weight: 600;
      color: var(--sp-color-text-primary, #202223);
    }

    .carrier-code {
      font-size: 12px;
      color: var(--sp-color-text-secondary, #6d7175);
      text-transform: uppercase;
    }

    .price-cell {
      font-weight: 700;
      font-size: 15px;
      font-variant-numeric: tabular-nums;
      color: var(--sp-color-text-primary, #202223);
    }

    .transit-cell {
      font-variant-numeric: tabular-nums;
    }

    .service-cell {
      max-width: 200px;
      color: var(--sp-color-text-secondary, #6d7175);
    }

    .badge-guaranteed {
      display: inline-flex;
      align-items: center;
      padding: 1px 6px;
      border-radius: 10px;
      font-size: 11px;
      font-weight: 500;
      background: rgba(0, 128, 96, 0.1);
      color: var(--sp-color-success, #008060);
      margin-left: 6px;
    }

    .selected-indicator {
      width: 3px;
      background: var(--sp-color-accent, #2c6ecb);
      position: absolute;
      left: 0;
      top: 0;
      bottom: 0;
    }

    tr.data-row {
      position: relative;
    }

    tr.data-row.selected td:first-child::before {
      content: '';
      position: absolute;
      left: 0;
      top: 0;
      bottom: 0;
      width: 3px;
      background: var(--sp-color-accent, #2c6ecb);
    }

    /* Loading skeleton */
    .skeleton {
      padding: 0;
    }

    .skeleton-row {
      display: flex;
      gap: 16px;
      padding: 14px 16px;
      border-bottom: 1px solid var(--sp-color-border, #e1e3e5);
    }

    .skeleton-row:last-child {
      border-bottom: none;
    }

    .skeleton-cell {
      height: 16px;
      background: var(--sp-color-surface, #f6f6f7);
      border-radius: 4px;
      animation: pulse 1.5s ease-in-out infinite;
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
    if (this.apiKey && this.requestJson) {
      this._fetchRates();
    }
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this._abortController?.abort();
  }

  willUpdate(changed: Map<string, unknown>) {
    if (
      (changed.has('requestJson') || changed.has('mode') || changed.has('apiKey')) &&
      this.apiKey &&
      this.requestJson
    ) {
      this._fetchRates();
    }
  }

  private async _fetchRates() {
    this._abortController?.abort();
    this._abortController = new AbortController();

    this._loading = true;
    this._error = '';
    this._rates = [];
    this._selectedId = '';

    let body: unknown;
    try {
      body = JSON.parse(this.requestJson);
    } catch {
      this._loading = false;
      this._error = 'Invalid request JSON';
      return;
    }

    try {
      const url = `${this.apiUrl}/rates/${this.mode}`;
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${this.apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
        signal: this._abortController.signal,
      });

      if (!res.ok) {
        const text = await res.text().catch(() => '');
        throw new Error(text || `HTTP ${res.status}`);
      }

      const data: ShippeekResponse = await res.json();
      this._rates = (data.rates || []).filter((r) => r.status === 'ok');
    } catch (err: unknown) {
      if (err instanceof Error && err.name === 'AbortError') return;
      this._error = err instanceof Error ? err.message : 'Failed to fetch rates';
    } finally {
      this._loading = false;
    }
  }

  private _sortedRates(): CarrierRate[] {
    const rates = [...this._rates];
    const dir = this._sortDir === 'asc' ? 1 : -1;

    rates.sort((a, b) => {
      if (this._sortField === 'price') {
        return (a.total - b.total) * dir;
      }
      const aDays = a.days ?? 999;
      const bDays = b.days ?? 999;
      return (aDays - bDays) * dir;
    });

    return rates;
  }

  private _toggleSort(field: SortField) {
    if (this._sortField === field) {
      this._sortDir = this._sortDir === 'asc' ? 'desc' : 'asc';
    } else {
      this._sortField = field;
      this._sortDir = 'asc';
    }
  }

  private _selectRate(rate: CarrierRate) {
    this._selectedId = rate.id || rate.ref;
    this.dispatchEvent(
      new CustomEvent('shippeek-rate-selected', {
        detail: rate,
        bubbles: true,
        composed: true,
      })
    );
  }

  private _formatCurrency(amount: number, currency = 'USD'): string {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency,
    }).format(amount);
  }

  private _sortArrow(field: SortField): string {
    if (this._sortField !== field) return '';
    return this._sortDir === 'asc' ? '\u25B2' : '\u25BC';
  }

  render() {
    if (!this.apiKey) {
      return html`
        <div class="card">
          <div class="config-error">API key required. Set the <code>api-key</code> attribute.</div>
        </div>
      `;
    }

    if (!this.requestJson) {
      return html`
        <div class="card">
          <div class="config-error">
            Set the <code>request-json</code> attribute with a rate request body.
          </div>
        </div>
      `;
    }

    if (this._loading) {
      return html`
        <div class="card">
          <div class="card-header">
            <span class="card-title">Loading Rates...</span>
          </div>
          <div class="skeleton">
            ${[1, 2, 3, 4, 5].map(
              () => html`
                <div class="skeleton-row">
                  <div class="skeleton-cell" style="width: 25%; min-width: 100px"></div>
                  <div class="skeleton-cell" style="width: 30%; min-width: 120px"></div>
                  <div class="skeleton-cell" style="width: 15%; min-width: 60px"></div>
                  <div class="skeleton-cell" style="width: 15%; min-width: 80px"></div>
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
            <button class="retry-btn" @click=${this._fetchRates}>Retry</button>
          </div>
        </div>
      `;
    }

    if (!this._rates.length) {
      return html`
        <div class="card">
          <div class="card-header">
            <span class="card-title">Rate Comparison</span>
          </div>
          <div class="empty-state">No rates available for this shipment.</div>
        </div>
      `;
    }

    const sorted = this._sortedRates();

    return html`
      <div class="card">
        <div class="card-header">
          <span class="card-title">Rate Comparison</span>
          <span class="rate-count">${this._rates.length} rate${this._rates.length !== 1 ? 's' : ''}</span>
        </div>

        <div class="table-wrapper">
          <table>
            <thead>
              <tr>
                <th>Carrier</th>
                <th>Service</th>
                <th
                  class="sortable"
                  @click=${() => this._toggleSort('transit')}
                >
                  Transit
                  <span class="sort-arrow">${this._sortArrow('transit')}</span>
                </th>
                <th
                  class="sortable"
                  @click=${() => this._toggleSort('price')}
                >
                  Price
                  <span class="sort-arrow">${this._sortArrow('price')}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              ${sorted.map((rate) => {
                const id = rate.id || rate.ref;
                const isSelected = this._selectedId === id;
                const transitText =
                  rate.days != null
                    ? `${rate.days}${rate.daysPlus ? '+' : ''} day${rate.days !== 1 ? 's' : ''}`
                    : '—';

                return html`
                  <tr
                    class="data-row ${isSelected ? 'selected' : ''}"
                    @click=${() => this._selectRate(rate)}
                  >
                    <td>
                      <div class="carrier-cell">
                        <span class="carrier-name">${rate.carrier}</span>
                        <span class="carrier-code">${rate.carrierCode}</span>
                      </div>
                    </td>
                    <td class="service-cell">
                      ${rate.serviceDescription || rate.serviceType}
                      ${rate.guaranteedService
                        ? html`<span class="badge-guaranteed">Guaranteed</span>`
                        : nothing}
                    </td>
                    <td class="transit-cell">${transitText}</td>
                    <td class="price-cell">${this._formatCurrency(rate.total, rate.currency)}</td>
                  </tr>
                `;
              })}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'shippeek-rates': ShippeekRates;
  }
}
