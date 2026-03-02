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
      font-family: var(--sp-font, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif);
      color: var(--sp-color-text-primary, #202223);
    }

    .card {
      background: var(--sp-color-bg, #ffffff);
      border: 1px solid var(--sp-color-border, #e1e3e5);
      border-radius: var(--sp-radius, 8px);
      padding: 20px;
      box-shadow: 0 1px 3px rgba(0, 0, 0, 0.08);
    }

    .card-header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      margin-bottom: 16px;
    }

    .carrier-info {
      display: flex;
      flex-direction: column;
      gap: 4px;
    }

    .carrier-name {
      font-size: 16px;
      font-weight: 600;
      color: var(--sp-color-text-primary, #202223);
    }

    .service-type {
      font-size: 13px;
      color: var(--sp-color-text-secondary, #6d7175);
    }

    .price {
      font-size: 24px;
      font-weight: 700;
      color: var(--sp-color-text-primary, #202223);
    }

    .currency {
      font-size: 14px;
      font-weight: 400;
      color: var(--sp-color-text-secondary, #6d7175);
    }

    .details {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 12px;
      padding-top: 16px;
      border-top: 1px solid var(--sp-color-border, #e1e3e5);
    }

    .detail-item {
      display: flex;
      flex-direction: column;
      gap: 2px;
    }

    .detail-label {
      font-size: 12px;
      font-weight: 500;
      color: var(--sp-color-text-secondary, #6d7175);
      text-transform: uppercase;
      letter-spacing: 0.5px;
    }

    .detail-value {
      font-size: 14px;
      font-weight: 500;
      color: var(--sp-color-text-primary, #202223);
    }

    .badge {
      display: inline-flex;
      align-items: center;
      padding: 2px 8px;
      border-radius: 12px;
      font-size: 12px;
      font-weight: 500;
    }

    .badge-guaranteed {
      background: rgba(0, 128, 96, 0.1);
      color: var(--sp-color-success, #008060);
    }

    .charges {
      margin-top: 16px;
      padding-top: 12px;
      border-top: 1px solid var(--sp-color-border, #e1e3e5);
    }

    .charges-title {
      font-size: 12px;
      font-weight: 500;
      color: var(--sp-color-text-secondary, #6d7175);
      text-transform: uppercase;
      letter-spacing: 0.5px;
      margin-bottom: 8px;
    }

    .charge-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 4px 0;
      font-size: 13px;
    }

    .charge-name {
      color: var(--sp-color-text-secondary, #6d7175);
    }

    .charge-amount {
      font-weight: 500;
      color: var(--sp-color-text-primary, #202223);
    }

    .error-state {
      padding: 20px;
      text-align: center;
      color: var(--sp-color-error, #d82c0d);
      font-size: 14px;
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
          <div>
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
