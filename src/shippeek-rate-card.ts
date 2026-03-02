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
  error?: string;
}

@customElement('shippeek-rate-card')
export class ShippeekRateCard extends LitElement {
  @property({ attribute: 'rate-json' })
  rateJson = '';

  @state()
  private _rate: CarrierRate | null = null;

  @state()
  private _parseError = false;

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
      padding: 16px;
      box-shadow: 0 1px 0 rgba(0, 0, 0, 0.05);
    }

    .card-header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 12px;
      margin-bottom: 16px;
    }

    .carrier-info {
      display: flex;
      flex-direction: column;
      gap: 2px;
      min-width: 0;
    }

    .carrier-name {
      font-size: 14px;
      font-weight: 650;
      color: #303030;
      letter-spacing: -0.1px;
    }

    .service-type {
      font-size: 12px;
      color: #616161;
    }

    .price-block {
      text-align: right;
      flex-shrink: 0;
    }

    .price {
      font-size: 20px;
      font-weight: 700;
      color: #303030;
      font-variant-numeric: tabular-nums;
      letter-spacing: -0.3px;
      white-space: nowrap;
    }

    .currency {
      font-size: 12px;
      font-weight: 450;
      color: #8a8a8a;
    }

    .details {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 12px;
      padding-top: 16px;
      border-top: 1px solid #ebebeb;
    }

    .detail-item {
      display: flex;
      flex-direction: column;
      gap: 2px;
    }

    .detail-label {
      font-size: 11px;
      font-weight: 550;
      color: #8a8a8a;
      text-transform: uppercase;
      letter-spacing: 0.3px;
    }

    .detail-value {
      font-size: 13px;
      font-weight: 550;
      color: #303030;
    }

    .badge {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      padding: 2px 8px;
      border-radius: 6px;
      font-size: 11px;
      font-weight: 550;
      width: fit-content;
      margin-top: 4px;
    }

    .badge-guaranteed {
      background: #affebf;
      color: #014b40;
    }

    .charges {
      margin-top: 16px;
      padding-top: 12px;
      border-top: 1px solid #ebebeb;
    }

    .charges-title {
      font-size: 11px;
      font-weight: 550;
      color: #8a8a8a;
      text-transform: uppercase;
      letter-spacing: 0.3px;
      margin-bottom: 8px;
    }

    .charge-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 3px 0;
      font-size: 12px;
    }

    .charge-name {
      color: #616161;
    }

    .charge-amount {
      font-weight: 550;
      color: #303030;
      font-variant-numeric: tabular-nums;
    }

    .error-state {
      padding: 20px;
      text-align: center;
      color: #8e0b21;
      font-size: 13px;
    }
  `;

  willUpdate(changed: Map<string, unknown>) {
    if (changed.has('rateJson')) {
      this._parseRate();
    }
  }

  private _parseRate() {
    if (!this.rateJson) {
      this._rate = null;
      this._parseError = false;
      return;
    }
    try {
      this._rate = JSON.parse(this.rateJson);
      this._parseError = false;
    } catch {
      this._rate = null;
      this._parseError = true;
    }
  }

  private _formatCurrency(amount: number, currency = 'USD'): string {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency,
    }).format(amount);
  }

  render() {
    if (this._parseError) {
      return html`<div class="card"><div class="error-state">Invalid rate data</div></div>`;
    }

    if (!this._rate) {
      return html`<div class="card"><div class="error-state">No rate data provided</div></div>`;
    }

    const rate = this._rate;
    const transitText = rate.days != null
      ? `${rate.days}${rate.daysPlus ? '+' : ''} day${rate.days !== 1 ? 's' : ''}`
      : 'N/A';

    return html`
      <div class="card">
        <div class="card-header">
          <div class="carrier-info">
            <span class="carrier-name">${rate.carrier}</span>
            <span class="service-type">${rate.serviceDescription || rate.serviceType}</span>
            ${rate.guaranteedService
              ? html`<span class="badge badge-guaranteed">Guaranteed</span>`
              : nothing}
          </div>
          <div class="price-block">
            <span class="price">${this._formatCurrency(rate.total, rate.currency)}</span>
            <span class="currency"> ${rate.currency || 'USD'}</span>
          </div>
        </div>

        <div class="details">
          <div class="detail-item">
            <span class="detail-label">Transit</span>
            <span class="detail-value">${transitText}</span>
          </div>
          <div class="detail-item">
            <span class="detail-label">Mode</span>
            <span class="detail-value">${rate.mode}</span>
          </div>
          <div class="detail-item">
            <span class="detail-label">Payment</span>
            <span class="detail-value">${rate.paymentTerms}</span>
          </div>
          <div class="detail-item">
            <span class="detail-label">Carrier Code</span>
            <span class="detail-value">${rate.carrierCode.toUpperCase()}</span>
          </div>
        </div>

        ${rate.charges?.length
          ? html`
              <div class="charges">
                <div class="charges-title">Charge Breakdown</div>
                ${rate.charges.map(
                  (charge) => html`
                    <div class="charge-row">
                      <span class="charge-name">${charge.name}</span>
                      <span class="charge-amount">${this._formatCurrency(charge.amount, rate.currency)}</span>
                    </div>
                  `
                )}
              </div>
            `
          : nothing}
      </div>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'shippeek-rate-card': ShippeekRateCard;
  }
}
