import { Linking, Alert, Share } from 'react-native';
import { RIDE_HUB_LOGO_BASE64 } from '../banner/ride_hub_logo_mini_b64';

export interface ReceiptItem {
  id?: string;
  name: string;
  quantity: number;
  price: number;
  isVeg?: boolean;
}

export interface StoreInfo {
  name?: string;
  address?: string;
  phone?: string;
  gstin?: string;
  category?: string;
  logo?: string;
}

export interface BillSummary {
  itemsSubtotal: number;
  deliveryFee: number;
  discountAmount: number;
  taxAmount: number;
  grandTotal: number;
  paymentMethodLabel: string;
  isPaidOnline: boolean;
}

const escapeHtml = (val: any): string =>
  String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

export const parseBillOrderItems = (cartItems: any, fallbackTotal?: number): ReceiptItem[] => {
  if (!cartItems) return [];
  let itemsList: ReceiptItem[] = [];

  if (Array.isArray(cartItems)) {
    itemsList = cartItems.map((it: any, index: number) => ({
      id: it.id || it.itemId || `item_${index}`,
      name: it.name || it.dishName || it.title || it.productName || 'Order Item',
      quantity: Number(it.quantity) || 1,
      price: Number(it.price) || 0,
      isVeg: it.isVeg !== false,
    }));
  } else if (typeof cartItems === 'object') {
    itemsList = Object.entries(cartItems).map(([key, val]: [string, any]) => {
      if (typeof val === 'number') {
        return {
          id: key,
          name: 'Order Item',
          quantity: val,
          price: 0,
        };
      }
      return {
        id: key,
        name: val?.name || val?.dishName || val?.title || val?.productName || 'Order Item',
        quantity: Number(val?.quantity) || 1,
        price: Number(val?.price) || 0,
        isVeg: val?.isVeg !== false,
      };
    });
  }

  const totalItemsSum = itemsList.reduce(
    (sum, it) => sum + (Number(it.price) || 0) * (Number(it.quantity) || 1),
    0
  );

  if (totalItemsSum === 0 && fallbackTotal && fallbackTotal > 0 && itemsList.length > 0) {
    const totalQty = itemsList.reduce((sum, it) => sum + (Number(it.quantity) || 1), 0) || 1;
    const perItemPrice = Math.round(fallbackTotal / totalQty);
    itemsList = itemsList.map((it) => ({
      ...it,
      price: it.price > 0 ? it.price : perItemPrice,
    }));
  }

  return itemsList;
};

export const getBillOrderTotal = (order: any): number => {
  if (!order) return 0;
  const sub = Number(order.subtotal);
  if (!isNaN(sub) && sub > 0) return sub;

  const items = parseBillOrderItems(order.cartItems || order.items);
  const itemsTotal = items.reduce(
    (sum, it) => sum + (Number(it.price) || 0) * (Number(it.quantity) || 1),
    0
  );
  if (itemsTotal > 0) return itemsTotal;

  const deliveryFee = Number(order.deliveryFee) || 0;
  const price = Number(order.price) || Number(order.totalAmount) || 0;
  return Math.max(0, price - deliveryFee);
};

export const getBillSummary = (order: any): BillSummary => {
  const itemsSubtotal = getBillOrderTotal(order);
  const deliveryFee = Number(order?.deliveryFee) || 0;
  const discountAmount = Number(order?.discount || order?.promoDiscount) || 0;
  const taxAmount = Number(order?.tax || order?.gst) || 0;
  const explicitTotal = Number(order?.totalAmount) || Number(order?.price) || 0;

  let grandTotal = itemsSubtotal;
  if (order?.includeDeliveryFeeInBill === false) {
    grandTotal = Math.max(0, itemsSubtotal + taxAmount - discountAmount);
  } else if (explicitTotal > 0 && explicitTotal >= itemsSubtotal - discountAmount) {
    grandTotal = explicitTotal;
  } else {
    grandTotal = Math.max(0, itemsSubtotal + deliveryFee + taxAmount - discountAmount);
  }

  const rawPayment = String(order?.paymentMethod || 'cash').toUpperCase();
  const isCash = rawPayment === 'CASH' || rawPayment === 'COD';
  const isPaidOnline = !isCash || String(order?.paymentStatus || '').toUpperCase() === 'PAID';

  return {
    itemsSubtotal,
    deliveryFee,
    discountAmount,
    taxAmount,
    grandTotal,
    paymentMethodLabel: isPaidOnline ? 'PAID ONLINE (PREPAID)' : 'CASH ON DELIVERY (COD)',
    isPaidOnline,
  };
};

export const formatBillDateTime = (dateVal?: any): string => {
  const d = dateVal ? new Date(dateVal) : new Date();
  if (isNaN(d.getTime())) return new Date().toLocaleString('en-IN');
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
};

/**
 * Generate branded HTML suitable for 58mm / 80mm POS Thermal & PDF Receipt Printing
 */
export const generateReceiptHtml = (order: any, store?: StoreInfo): string => {
  const storeName = store?.name || order?.restaurantName || 'RIDEHUB STORE PARTNER';
  const storeAddr = store?.address || order?.restaurantAddress || 'Authorized RideHub Partner Outlet';
  const storePhone = store?.phone || order?.restaurantPhone || '';
  const storeGstin = store?.gstin || '';

  const orderId = String(order?.bookingId || order?.rideId || order?._id || order?.id || '').slice(-6).toUpperCase() || 'ORDER';
  const fullOrderId = String(order?.bookingId || order?.rideId || order?._id || order?.id || 'ORDER');
  const dateTime = formatBillDateTime(order?.createdAt || order?.orderDate);
  const customerName = order?.customerName || order?.userName || 'Customer';
  const customerPhone = order?.customerPhone || order?.userPhone || '';
  const customerAddress = order?.destinationAddress || order?.serviceAddress || order?.deliveryAddress || 'Standard Delivery';
  const orderStatus = (order?.status || 'NEW ORDER').toUpperCase().replace(/_/g, ' ');

  const summary = getBillSummary(order);
  const items = parseBillOrderItems(order?.cartItems || order?.items, summary.itemsSubtotal);

  const itemsRowsHtml = items.map((it, idx) => {
    const itemTotal = (Number(it.price) || 0) * (Number(it.quantity) || 1);
    return `
      <tr>
        <td style="padding: 6px 0; font-weight: 600; font-size: 12.5px; color: #0F172A;">${idx + 1}. ${escapeHtml(it.name)}</td>
        <td style="padding: 6px 4px; text-align: center; font-size: 12.5px; color: #334155;">x${it.quantity}</td>
        <td style="padding: 6px 4px; text-align: right; font-size: 12px; color: #64748B;">₹${it.price}</td>
        <td style="padding: 6px 0; text-align: right; font-weight: 800; font-size: 12.5px; color: #0F172A;">₹${itemTotal}</td>
      </tr>
    `;
  }).join('');

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <title>RideHub Invoice #${escapeHtml(orderId)}</title>
  <style>
    @page {
      size: 80mm auto;
      margin: 0;
    }
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif;
      background: #FFFFFF;
      color: #0F172A;
      margin: 0;
      padding: 16px;
      width: 100%;
      max-width: 390px;
      box-sizing: border-box;
      font-size: 12px;
      line-height: 1.4;
    }
    .brand-bar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      background: #F0F7FF;
      border: 1.5px solid #BFDBFE;
      border-radius: 12px;
      padding: 10px 12px;
      margin-bottom: 12px;
    }
    .brand-left {
      display: flex;
      align-items: center;
      gap: 10px;
    }
    .brand-logo {
      width: 42px;
      height: 42px;
      border-radius: 10px;
      object-fit: cover;
      border: 1.5px solid #0066FF;
    }
    .brand-title {
      font-size: 16px;
      font-weight: 900;
      color: #0057FF;
      letter-spacing: 0.3px;
    }
    .brand-sub {
      font-size: 9px;
      font-weight: 700;
      color: #0284C7;
      letter-spacing: 0.8px;
    }
    .invoice-pill {
      background: #0066FF;
      color: #FFFFFF;
      font-size: 9.5px;
      font-weight: 800;
      padding: 4px 8px;
      border-radius: 6px;
      letter-spacing: 0.5px;
    }
    .text-center { text-align: center; }
    .text-right { text-align: right; }
    .bold { font-weight: 700; }
    .store-title { font-size: 16px; font-weight: 900; color: #0F172A; text-transform: uppercase; letter-spacing: 0.4px; }
    .divider-dash { border-top: 1.5px dashed #CBD5E1; margin: 10px 0; }
    .divider-solid { border-top: 1.5px solid #E2E8F0; margin: 8px 0; }
    table { width: 100%; border-collapse: collapse; }
    th { border-bottom: 1.5px solid #E2E8F0; padding: 6px 0; font-size: 10.5px; color: #475569; text-transform: uppercase; letter-spacing: 0.5px; }
    .cust-box {
      background: #F8FAFC;
      border: 1px solid #E2E8F0;
      border-radius: 8px;
      padding: 8px 10px;
    }
    .total-bar {
      background: #EFF6FF;
      border: 1.5px solid #93C5FD;
      border-radius: 8px;
      padding: 8px 10px;
      margin-top: 6px;
    }
    .pay-pill {
      display: inline-block;
      padding: 2px 7px;
      border-radius: 5px;
      font-size: 10px;
      font-weight: 800;
      background: ${summary.isPaidOnline ? '#DCFCE7' : '#DBEAFE'};
      color: ${summary.isPaidOnline ? '#15803D' : '#1D4ED8'};
    }
    @media print {
      body { width: 100% !important; padding: 6px !important; }
      .no-print { display: none !important; }
    }
  </style>
</head>
<body>
  <div class="brand-bar">
    <div class="brand-left">
      <img class="brand-logo" src="${RIDE_HUB_LOGO_BASE64}" alt="RideHub" />
      <div>
        <div class="brand-title">RideHub</div>
        <div class="brand-sub">RIDE • FOOD • DELIVERY</div>
      </div>
    </div>
    <div class="invoice-pill">TAX INVOICE</div>
  </div>

  <div class="text-center">
    <div class="store-title">${escapeHtml(storeName)}</div>
    <div style="font-size: 11px; color: #475569; margin-top: 2px;">${escapeHtml(storeAddr)}</div>
    ${storePhone ? `<div style="font-size: 11px; color: #475569;">Tel: ${escapeHtml(storePhone)}</div>` : ''}
    ${storeGstin ? `<div style="font-size: 10.5px; color: #334155; font-weight: 700;">GSTIN: ${escapeHtml(storeGstin)}</div>` : ''}
  </div>

  <div class="divider-dash"></div>

  <table style="font-size: 11.5px;">
    <tr>
      <td style="padding: 2px 0; color: #64748B;">Order ID:</td>
      <td class="text-right bold" style="padding: 2px 0;">#${escapeHtml(orderId)}</td>
    </tr>
    <tr>
      <td style="padding: 2px 0; color: #64748B;">Ref No:</td>
      <td class="text-right" style="padding: 2px 0; font-size: 10.5px; color: #475569;">${escapeHtml(fullOrderId.slice(-12).toUpperCase())}</td>
    </tr>
    <tr>
      <td style="padding: 2px 0; color: #64748B;">Date & Time:</td>
      <td class="text-right" style="padding: 2px 0;">${escapeHtml(dateTime)}</td>
    </tr>
    <tr>
      <td style="padding: 2px 0; color: #64748B;">Status:</td>
      <td class="text-right bold" style="padding: 2px 0;">${escapeHtml(orderStatus)}</td>
    </tr>
    <tr>
      <td style="padding: 3px 0; color: #64748B;">Payment:</td>
      <td class="text-right" style="padding: 3px 0;"><span class="pay-pill">${escapeHtml(summary.paymentMethodLabel)}</span></td>
    </tr>
  </table>

  <div class="divider-dash"></div>

  <div class="cust-box">
    <div class="bold" style="font-size: 10px; color: #0066FF; letter-spacing: 0.6px; margin-bottom: 3px;">BILLED TO / DELIVERY</div>
    <div style="font-weight: 800; font-size: 13px; color: #0F172A;">${escapeHtml(customerName)}</div>
    ${customerPhone ? `<div style="font-size: 11.5px; color: #334155; margin-top: 2px;">Tel: ${escapeHtml(customerPhone)}</div>` : ''}
    <div style="font-size: 11px; color: #64748B; margin-top: 2px;">${escapeHtml(customerAddress)}</div>
  </div>

  <div class="divider-dash"></div>

  <table>
    <thead>
      <tr>
        <th style="text-align: left;">Item</th>
        <th style="text-align: center;">Qty</th>
        <th style="text-align: right;">Rate</th>
        <th style="text-align: right;">Amount</th>
      </tr>
    </thead>
    <tbody>
      ${itemsRowsHtml || '<tr><td colspan="4" class="text-center" style="padding: 8px 0;">1x Order Package</td></tr>'}
    </tbody>
  </table>

  <div class="divider-solid"></div>

  <table style="font-size: 12px;">
    <tr>
      <td style="padding: 2px 0; color: #475569;">Items Subtotal</td>
      <td class="text-right bold" style="padding: 2px 0;">₹${summary.itemsSubtotal}</td>
    </tr>
    ${summary.deliveryFee > 0 ? `
    <tr>
      <td style="padding: 2px 0; color: #475569;">Delivery Partner Fee</td>
      <td class="text-right" style="padding: 2px 0;">₹${summary.deliveryFee}</td>
    </tr>` : ''}
    ${summary.taxAmount > 0 ? `
    <tr>
      <td style="padding: 2px 0; color: #475569;">GST / Taxes</td>
      <td class="text-right" style="padding: 2px 0;">₹${summary.taxAmount}</td>
    </tr>` : ''}
    ${summary.discountAmount > 0 ? `
    <tr>
      <td style="padding: 2px 0; color: #16A34A;">Discount Applied</td>
      <td class="text-right" style="padding: 2px 0; color: #16A34A;">-₹${summary.discountAmount}</td>
    </tr>` : ''}
  </table>

  <div class="total-bar">
    <table>
      <tr>
        <td style="font-size: 14px; font-weight: 900; color: #0F172A;">NET GRAND TOTAL</td>
        <td class="text-right" style="font-size: 17px; font-weight: 900; color: #0057FF;">₹${summary.grandTotal}</td>
      </tr>
    </table>
  </div>

  <div class="divider-dash"></div>

  <div class="text-center" style="font-size: 11px; margin-top: 6px; color: #475569;">
    <div style="font-weight: 800; color: #0F172A;">Thank You For Ordering With RideHub!</div>
    <div style="margin-top: 2px; font-size: 10px; color: #94A3B8;">Verified Digital & Thermal Invoice • RideHub Partner POS</div>
  </div>
</body>
</html>`;
};

/**
 * Generate ESC/POS Formatted Plaintext Receipt
 */
export const generateEscPosText = (order: any, store?: StoreInfo): string => {
  const storeName = store?.name || order?.restaurantName || 'RIDEHUB STORE PARTNER';
  const orderId = String(order?.bookingId || order?.rideId || order?._id || order?.id || '000000').slice(-6).toUpperCase();
  const dateTime = formatBillDateTime(order?.createdAt || order?.orderDate);
  const customerName = order?.customerName || order?.userName || 'Customer';
  const customerPhone = order?.customerPhone || order?.userPhone || '';
  const customerAddress = order?.destinationAddress || order?.serviceAddress || order?.deliveryAddress || 'Customer Address';
  const summary = getBillSummary(order);
  const items = parseBillOrderItems(order?.cartItems || order?.items, summary.itemsSubtotal);

  let text = `================================\n`;
  text += `      RIDEHUB OFFICIAL BILL     \n`;
  text += `      ${storeName.toUpperCase()}\n`;
  text += `================================\n`;
  text += `Order ID : #${orderId}\n`;
  text += `Date/Time: ${dateTime}\n`;
  text += `Payment  : ${summary.paymentMethodLabel}\n`;
  text += `Customer : ${customerName}${customerPhone ? ` (${customerPhone})` : ''}\n`;
  text += `Address  : ${customerAddress}\n`;
  text += `--------------------------------\n`;
  text += `ITEM                QTY    PRICE\n`;
  text += `--------------------------------\n`;

  items.forEach((it) => {
    const itemTotal = (Number(it.price) || 0) * (Number(it.quantity) || 1);
    const itemName = it.name.length > 18 ? it.name.substring(0, 16) + '..' : it.name.padEnd(18, ' ');
    const qtyStr = `x${it.quantity}`.padEnd(5, ' ');
    const priceStr = `₹${itemTotal}`.padStart(7, ' ');
    text += `${itemName} ${qtyStr} ${priceStr}\n`;
  });

  text += `--------------------------------\n`;
  text += `SUBTOTAL        : ₹${summary.itemsSubtotal}\n`;
  if (summary.deliveryFee > 0) {
    text += `DELIVERY FEE    : ₹${summary.deliveryFee}\n`;
  }
  if (summary.discountAmount > 0) {
    text += `DISCOUNT        : -₹${summary.discountAmount}\n`;
  }
  text += `GRAND TOTAL     : ₹${summary.grandTotal}\n`;
  text += `================================\n`;
  text += `   THANK YOU FOR USING RIDEHUB  \n`;
  text += `   Verified Order Invoice       \n\n`;

  return text;
};

/**
 * Share receipt via OS Share Sheet (works seamlessly on Android/iOS)
 */
export const shareReceiptAsText = async (order: any, store?: StoreInfo): Promise<boolean> => {
  try {
    const orderId = String(order?.bookingId || order?.rideId || order?._id || order?.id || '').slice(-6).toUpperCase() || 'ORDER';
    const rawText = generateEscPosText(order, store);
    await Share.share({
      title: `RideHub Bill #${orderId}`,
      message: rawText,
    });
    return true;
  } catch (e) {
    console.warn('[BillPrintService] Share receipt error:', e);
    return false;
  }
};

/**
 * Share receipt directly via WhatsApp
 */
export const shareReceiptViaWhatsApp = (order: any, store?: StoreInfo) => {
  try {
    const rawText = generateEscPosText(order, store);
    const encoded = encodeURIComponent(rawText);
    const phone = (order?.customerPhone || '').replace(/[^0-9]/g, '');
    const url = phone ? `whatsapp://send?phone=${phone}&text=${encoded}` : `whatsapp://send?text=${encoded}`;
    Linking.openURL(url).catch(() => {
      Linking.openURL(`https://wa.me/?text=${encoded}`).catch(() => {
        shareReceiptAsText(order, store).catch(() => {
          Alert.alert('Notice', 'Could not open WhatsApp.');
        });
      });
    });
  } catch (e) {
    console.warn('[BillPrintService] WhatsApp share error:', e);
  }
};
