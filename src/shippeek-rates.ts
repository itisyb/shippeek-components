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

  @property({ type: Boolean })
  demo = false;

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
      padding: 12px 16px;
      border-bottom: 1px solid #ebebeb;
    }

    .card-title {
      font-size: 14px;
      font-weight: 650;
      letter-spacing: -0.1px;
    }

    .rate-count {
      font-size: 12px;
      font-weight: 550;
      color: #616161;
      background: #f1f1f1;
      padding: 2px 8px;
      border-radius: 6px;
    }

    /* Table */
    .table-wrapper {
      overflow-x: auto;
    }

    table {
      width: 100%;
      border-collapse: collapse;
    }

    th {
      padding: 8px 16px;
      text-align: left;
      font-size: 12px;
      font-weight: 550;
      color: #616161;
      white-space: nowrap;
      border-bottom: 1px solid #ebebeb;
      background: #f7f7f7;
    }

    th.sortable {
      cursor: pointer;
      user-select: none;
      transition: color 0.1s;
    }

    th.sortable:hover {
      color: #303030;
    }

    .sort-arrow {
      display: inline-block;
      margin-left: 2px;
      font-size: 9px;
      opacity: 0.6;
    }

    td {
      padding: 10px 16px;
      font-size: 13px;
      border-bottom: 1px solid #ebebeb;
      vertical-align: middle;
    }

    tr:last-child td {
      border-bottom: none;
    }

    tr.data-row {
      cursor: pointer;
      transition: background 0.08s;
      position: relative;
    }

    tr.data-row:hover {
      background: #f7f7f7;
    }

    tr.data-row.selected {
      background: #f0f5ff;
    }

    tr.data-row.selected:hover {
      background: #e8f0fe;
    }

    tr.data-row.selected td:first-child::before {
      content: '';
      position: absolute;
      left: 0;
      top: 0;
      bottom: 0;
      width: 3px;
      background: #303030;
      border-radius: 0 2px 2px 0;
    }

    .carrier-cell {
      display: flex;
      flex-direction: column;
      gap: 1px;
    }

    .carrier-name {
      font-weight: 600;
      color: #303030;
      font-size: 13px;
    }

    .carrier-code {
      font-size: 11px;
      color: #8a8a8a;
      text-transform: uppercase;
      letter-spacing: 0.3px;
    }

    .price-cell {
      font-weight: 650;
      font-size: 13px;
      font-variant-numeric: tabular-nums;
      color: #303030;
    }

    .transit-cell {
      font-variant-numeric: tabular-nums;
      color: #616161;
      font-size: 13px;
    }

    .service-cell {
      max-width: 200px;
      color: #616161;
      font-size: 13px;
    }

    .badge-guaranteed {
      display: inline-flex;
      align-items: center;
      padding: 2px 8px;
      border-radius: 6px;
      font-size: 11px;
      font-weight: 550;
      background: #affebf;
      color: #014b40;
      margin-left: 6px;
    }

    /* Loading skeleton */
    .skeleton { padding: 0; }

    .skeleton-row {
      display: flex;
      gap: 16px;
      padding: 12px 16px;
      border-bottom: 1px solid #ebebeb;
    }

    .skeleton-row:last-child { border-bottom: none; }

    .skeleton-cell {
      height: 14px;
      background: #f1f1f1;
      border-radius: 6px;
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
      color: #616161;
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

    .config-error {
      padding: 20px;
      text-align: center;
      font-size: 13px;
      color: #616161;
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
      color: #616161;
      font-size: 13px;
    }
  `;

  connectedCallback() {
    super.connectedCallback();
    if (this.demo) {
      this._loadDemoData();
      return;
    }
    if (this.apiKey && this.requestJson) {
      this._fetchRates();
    }
  }

  private _loadDemoData() {
    this._rates = [
      { ref: 'r1', id: 'r1', status: 'ok', carrier: 'Estes Express', carrierCode: 'exla', serviceType: 'Standard', serviceDescription: 'Standard LTL', total: 452.38, days: 3, mode: 'LTL', paymentTerms: 'Prepaid', charges: [{ name: 'Linehaul', amount: 380.00, code: 'LH', providerDetail: 'Base freight' }, { name: 'Fuel Surcharge', amount: 72.38, code: 'FSC', providerDetail: 'Fuel adjustment' }], guaranteedService: false },
      { ref: 'r2', id: 'r2', status: 'ok', carrier: 'FedEx Freight', carrierCode: 'fxfe', serviceType: 'Priority', serviceDescription: 'FedEx Freight Priority', total: 618.50, days: 2, mode: 'LTL', paymentTerms: 'Prepaid', charges: [{ name: 'Linehaul', amount: 520.00, code: 'LH', providerDetail: 'Base freight' }, { name: 'Fuel Surcharge', amount: 98.50, code: 'FSC', providerDetail: 'Fuel adjustment' }], guaranteedService: true },
      { ref: 'r3', id: 'r3', status: 'ok', carrier: 'XPO Logistics', carrierCode: 'cnwy', serviceType: 'Standard', serviceDescription: 'Standard LTL', total: 389.75, days: 4, mode: 'LTL', paymentTerms: 'Prepaid', charges: [{ name: 'Linehaul', amount: 335.00, code: 'LH', providerDetail: 'Base freight' }, { name: 'Fuel Surcharge', amount: 54.75, code: 'FSC', providerDetail: 'Fuel adjustment' }], guaranteedService: false },
      { ref: 'r4', id: 'r4', status: 'ok', carrier: 'Old Dominion', carrierCode: 'odfl', serviceType: 'Standard', serviceDescription: 'OD Domestic LTL', total: 510.20, days: 3, mode: 'LTL', paymentTerms: 'Prepaid', charges: [{ name: 'Linehaul', amount: 440.00, code: 'LH', providerDetail: 'Base freight' }, { name: 'Fuel Surcharge', amount: 70.20, code: 'FSC', providerDetail: 'Fuel adjustment' }], guaranteedService: false },
      { ref: 'r5', id: 'r5', status: 'ok', carrier: 'Saia', carrierCode: 'saia', serviceType: 'Standard', serviceDescription: 'Saia LTL Freight', total: 425.00, days: 3, mode: 'LTL', paymentTerms: 'Prepaid', charges: [{ name: 'Linehaul', amount: 365.00, code: 'LH', providerDetail: 'Base freight' }, { name: 'Fuel Surcharge', amount: 60.00, code: 'FSC', providerDetail: 'Fuel adjustment' }], guaranteedService: false },
    ];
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
    if (!this.demo && !this.apiKey) {
      return html`
        <div class="card">
          <div class="config-error">API key required. Set the <code>api-key</code> attribute.</div>
        </div>
      `;
    }

    if (!this.demo && !this.requestJson) {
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
