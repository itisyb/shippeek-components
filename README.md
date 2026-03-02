# @shippeek/components

Self-contained Lit web components for the Shippeek shipping API. Drop into any framework — React, Vue, Svelte, Astro, or plain HTML.

## Install

```bash
npm install @shippeek/components
# or
bun add @shippeek/components
```

## Components

### `<shippeek-tracker>`

Displays a tracking timeline for a shipment.

| Attribute         | Type   | Default                      | Description          |
| ----------------- | ------ | ---------------------------- | -------------------- |
| `tracking-number` | string | —                            | Tracking number      |
| `carrier`         | string | —                            | Carrier code         |
| `api-key`         | string | —                            | Shippeek API key     |
| `api-url`         | string | `https://api.shippeek.com`   | Base API URL         |

### `<shippeek-rates>`

Rate comparison table — fetches and displays LTL or parcel rates from multiple carriers.

| Attribute      | Type             | Default                    | Description                       |
| -------------- | ---------------- | -------------------------- | --------------------------------- |
| `api-key`      | string           | —                          | Shippeek API key                  |
| `api-url`      | string           | `https://api.shippeek.com` | Base API URL                      |
| `mode`         | `ltl` / `parcel` | `ltl`                      | Rate mode                         |
| `request-json` | string (JSON)    | —                          | JSON-stringified rate request body |

**Events:**

- `shippeek-rate-selected` — Fired when a user clicks a rate row. `event.detail` contains the `CarrierRate` object.

### `<shippeek-rate-card>`

Presentational card for a single rate. No API calls.

| Attribute   | Type          | Description                             |
| ----------- | ------------- | --------------------------------------- |
| `rate-json` | string (JSON) | JSON-stringified `CarrierRate` object   |

---

## Usage

### Plain HTML

```html
<!-- Include the tokens (optional — for design token overrides) -->
<link rel="stylesheet" href="node_modules/@shippeek/components/src/tokens.css" />

<!-- Load the components -->
<script type="module" src="node_modules/@shippeek/components/dist/index.js"></script>

<!-- Tracker -->
<shippeek-tracker
  tracking-number="1234567890"
  carrier="fedex"
  api-key="your-api-key"
></shippeek-tracker>

<!-- Rates table -->
<shippeek-rates
  api-key="your-api-key"
  mode="ltl"
  request-json='{"originPostalCode":"90210","destPostalCode":"10001","items":[{"weight":500,"freightClass":70,"pieces":1}]}'
></shippeek-rates>

<!-- Single rate card -->
<shippeek-rate-card
  rate-json='{"carrier":"Estes","carrierCode":"exla","serviceDescription":"Standard LTL","total":450.00,"days":3,"mode":"LTL","paymentTerms":"Prepaid","charges":[]}'
></shippeek-rate-card>
```

### React

```tsx
import { useRef, useEffect } from 'react';
import '@shippeek/components';

function TrackingWidget() {
  return (
    <shippeek-tracker
      tracking-number="1234567890"
      carrier="fedex"
      api-key="your-api-key"
    />
  );
}

function RateComparison({ requestBody }: { requestBody: object }) {
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const handler = (e: Event) => {
      const rate = (e as CustomEvent).detail;
      console.log('Selected rate:', rate);
    };

    el.addEventListener('shippeek-rate-selected', handler);
    return () => el.removeEventListener('shippeek-rate-selected', handler);
  }, []);

  return (
    <shippeek-rates
      ref={ref}
      api-key="your-api-key"
      mode="ltl"
      request-json={JSON.stringify(requestBody)}
    />
  );
}
```

> For TypeScript with React, add this to a `.d.ts` file:
>
> ```ts
> declare namespace JSX {
>   interface IntrinsicElements {
>     'shippeek-tracker': any;
>     'shippeek-rates': any;
>     'shippeek-rate-card': any;
>   }
> }
> ```

### Overriding Design Tokens

Override any CSS custom property to match your brand:

```css
:root {
  --sp-color-accent: #7c3aed;     /* Purple instead of blue */
  --sp-color-bg: #0f172a;         /* Dark background */
  --sp-color-surface: #1e293b;
  --sp-color-text-primary: #f1f5f9;
  --sp-color-text-secondary: #94a3b8;
  --sp-color-border: #334155;
  --sp-radius: 12px;              /* Rounder corners */
}
```

## Design

Components follow Polaris-inspired design patterns:
- Clean data-dense tables with clear hierarchy
- Card-based layouts with subtle shadows
- Status badges with semantic colors
- Professional, enterprise feel
- All styling via CSS custom properties — zero external dependencies
