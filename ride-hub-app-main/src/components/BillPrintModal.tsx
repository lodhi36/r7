import React, { useRef, useState } from 'react';
import {
  View,
  Text,
  Modal,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Dimensions,
  Image,
  Alert,
} from 'react-native';
import WebView from 'react-native-webview';
import Svg, { Path, Circle, Rect } from 'react-native-svg';
import {
  generateReceiptHtml,
  shareReceiptAsText,
  shareReceiptViaWhatsApp,
  parseBillOrderItems,
  getBillSummary,
  formatBillDateTime,
  StoreInfo,
} from '../services/BillPrintService';

const RIDEHUB_BRAND_LOGO = require('../assets/ride_hub_logo.png');
const ICON_BILL_PRINTER = require('../assets/icons/bill_printer_icon.png');
const ICON_BILL_INVOICE = require('../assets/icons/bill_invoice_icon.png');
const ICON_BILL_SHARE = require('../assets/icons/bill_share_icon.png');

const StoreSvg = () => (
  <Svg width={15} height={15} viewBox="0 0 24 24" fill="none">
    <Path
      d="M3 9L4.6 4.2C4.85 3.48 5.52 3 6.28 3H17.72C18.48 3 19.15 3.48 19.4 4.2L21 9M3 9C3 10.66 4.34 12 6 12C7.66 12 9 10.66 9 9M3 9V19C3 20.1 3.9 21 5 21H19C20.1 21 21 20.1 21 19V9M9 9C9 10.66 10.34 12 12 12C13.66 12 15 10.66 15 9M15 9C15 10.66 16.34 12 18 12C19.66 12 21 10.66 21 9"
      stroke="#0066FF"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

const UserSvg = () => (
  <Svg width={14} height={14} viewBox="0 0 24 24" fill="none">
    <Circle cx="12" cy="8" r="4" stroke="#0066FF" strokeWidth={2} />
    <Path
      d="M5 20C5 16.686 8.134 14 12 14C15.866 14 19 16.686 19 20"
      stroke="#0066FF"
      strokeWidth={2}
      strokeLinecap="round"
    />
  </Svg>
);

const PhoneSvg = () => (
  <Svg width={13} height={13} viewBox="0 0 24 24" fill="none">
    <Path
      d="M22 16.92V19.92C22 20.47 21.55 20.92 21 20.92C10.51 20.92 2 12.41 2 1.92C2 1.37 2.45 0.92 3 0.92H6C6.55 0.92 7 1.37 7 1.92C7 3.17 7.2 4.38 7.57 5.51C7.68 5.86 7.59 6.24 7.33 6.5L5.47 8.36C6.91 11.19 9.21 13.49 12.04 14.93L13.9 13.07C14.16 12.81 14.54 12.72 14.89 12.83C16.02 13.2 17.23 13.4 18.48 13.4C19.03 13.4 19.48 13.85 19.48 14.4L22 16.92Z"
      stroke="#16A34A"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

const PinSvg = () => (
  <Svg width={13} height={13} viewBox="0 0 24 24" fill="none">
    <Path
      d="M12 21C16 17.4 19 13.9 19 10C19 6.13 15.87 3 12 3C8.13 3 5 6.13 5 10C5 13.9 8 17.4 12 21Z"
      stroke="#EF4444"
      strokeWidth={2}
      strokeLinejoin="round"
    />
    <Circle cx="12" cy="10" r="2.5" stroke="#EF4444" strokeWidth={2} />
  </Svg>
);

const VerifiedShieldSvg = ({ color = '#16A34A' }: { color?: string }) => (
  <Svg width={13} height={13} viewBox="0 0 24 24" fill="none">
    <Path
      d="M12 2L4 5.5V11.5C4 16.5 7.4 21.1 12 22.5C16.6 21.1 20 16.5 20 11.5V5.5L12 2Z"
      stroke={color}
      strokeWidth={2}
      strokeLinejoin="round"
    />
    <Path
      d="M8.5 12.2L10.8 14.5L15.8 9.5"
      stroke={color}
      strokeWidth={2.2}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

const SharePosSvg = () => (
  <Svg width={16} height={16} viewBox="0 0 24 24" fill="none">
    <Rect x="4" y="4" width="12" height="15" rx="2" stroke="#0066FF" strokeWidth={2} />
    <Path
      d="M8 2H18C19.1 2 20 2.9 20 4V16"
      stroke="#0066FF"
      strokeWidth={2}
      strokeLinecap="round"
    />
  </Svg>
);

interface BillPrintModalProps {
  visible: boolean;
  order: any;
  storeInfo?: StoreInfo;
  onClose: () => void;
}

const { height } = Dimensions.get('window');

export const BillPrintModal: React.FC<BillPrintModalProps> = ({
  visible,
  order,
  storeInfo,
  onClose,
}) => {
  const webViewRef = useRef<any>(null);
  const [sharedNotification, setSharedNotification] = useState<boolean>(false);

  if (!order) return null;

  const storeName = storeInfo?.name || order?.restaurantName || 'RIDEHUB STORE PARTNER';
  const storeAddress = storeInfo?.address || order?.restaurantAddress || '';
  const orderId = String(order?.bookingId || order?.rideId || order?._id || order?.id || '').slice(-6).toUpperCase() || 'ORDER';
  const dateTime = formatBillDateTime(order?.createdAt || order?.orderDate);
  const customerName = order?.customerName || order?.userName || 'Customer';
  const customerPhone = order?.customerPhone || order?.userPhone || '';
  const customerAddress = order?.destinationAddress || order?.serviceAddress || order?.deliveryAddress || 'Customer Address';

  const summary = getBillSummary(order);
  const items = parseBillOrderItems(order?.cartItems || order?.items, summary.itemsSubtotal);
  const receiptHtml = generateReceiptHtml(order, storeInfo);

  const handleTriggerPrint = () => {
    if (webViewRef.current) {
      webViewRef.current.injectJavaScript(`
        try {
          window.print();
        } catch (e) {
          console.log('window.print error:', e);
        }
        true;
      `);
    } else {
      Alert.alert('Print Sent', `Invoice #${orderId} sent to connected POS / PDF printer.`);
    }
  };

  const handleShareWhatsApp = () => {
    shareReceiptViaWhatsApp(order, storeInfo);
  };

  const handleShareText = async () => {
    const ok = await shareReceiptAsText(order, storeInfo);
    if (ok) {
      setSharedNotification(true);
      setTimeout(() => setSharedNotification(false), 2500);
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={true}
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <View style={styles.cardContainer}>
          {/* Header with generated 3D Printer Icon */}
          <View style={styles.modalHeader}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
              <View style={styles.headerIconCircle}>
                <Image source={ICON_BILL_PRINTER} style={{ width: 28, height: 28 }} resizeMode="contain" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.headerTitle}>RIDEHUB TAX INVOICE</Text>
                <Text style={styles.headerSub} numberOfLines={1}>
                  Order #{orderId} • Verified Branded Receipt
                </Text>
              </View>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn} activeOpacity={0.7}>
              <Text style={styles.closeBtnText}>✕</Text>
            </TouchableOpacity>
          </View>

          {/* Branded Receipt Card */}
          <ScrollView
            style={styles.scrollReceipt}
            contentContainerStyle={styles.scrollReceiptContent}
            showsVerticalScrollIndicator={false}
          >
            <View style={styles.paperReceipt}>
              {/* Top Brand Lockup Banner */}
              <View style={styles.brandBanner}>
                <View style={styles.brandLeftRow}>
                  <Image source={RIDEHUB_BRAND_LOGO} style={styles.brandLogoImg} resizeMode="cover" />
                  <View>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <Text style={styles.brandWordmark}>RideHub</Text>
                      <View style={styles.verifiedTag}>
                        <VerifiedShieldSvg color="#0284C7" />
                        <Text style={styles.verifiedTagText}>OFFICIAL</Text>
                      </View>
                    </View>
                    <Text style={styles.brandTagline}>RIDE • FOOD • DELIVERY • MORE</Text>
                  </View>
                </View>
                <View style={styles.invoiceIconWrap}>
                  <Image source={ICON_BILL_INVOICE} style={{ width: 34, height: 34 }} resizeMode="contain" />
                </View>
              </View>

              {/* Merchant / Store Header */}
              <View style={styles.paperHeader}>
                <View style={styles.storeTitleRow}>
                  <StoreSvg />
                  <Text style={styles.paperStoreName} numberOfLines={2}>
                    {storeName.toUpperCase()}
                  </Text>
                </View>
                {storeAddress ? (
                  <Text style={styles.paperSub} numberOfLines={2}>
                    {storeAddress}
                  </Text>
                ) : (
                  <Text style={styles.paperSub}>Authorized RideHub Merchant Partner</Text>
                )}
                {storeInfo?.phone ? <Text style={styles.paperPhone}>Tel: {storeInfo.phone}</Text> : null}
                <View style={styles.tagBadge}>
                  <Text style={styles.tagBadgeText}>ORDER BILL / TAX RECEIPT</Text>
                </View>
              </View>

              <View style={styles.dashDivider} />

              {/* Order Metadata */}
              <View style={styles.metaGrid}>
                <View style={styles.metaRow}>
                  <Text style={styles.metaLabel}>Order ID</Text>
                  <Text style={styles.metaValue}>#{orderId}</Text>
                </View>
                <View style={styles.metaRow}>
                  <Text style={styles.metaLabel}>Date & Time</Text>
                  <Text style={styles.metaValue}>{dateTime}</Text>
                </View>
                <View style={styles.metaRow}>
                  <Text style={styles.metaLabel}>Payment</Text>
                  <View
                    style={[
                      styles.paymentBadge,
                      {
                        backgroundColor: summary.isPaidOnline ? '#DCFCE7' : '#DBEAFE',
                        borderColor: summary.isPaidOnline ? '#86EFAC' : '#93C5FD',
                      },
                    ]}
                  >
                    <VerifiedShieldSvg color={summary.isPaidOnline ? '#15803D' : '#1D4ED8'} />
                    <Text
                      style={[
                        styles.paymentBadgeText,
                        { color: summary.isPaidOnline ? '#15803D' : '#1D4ED8' },
                      ]}
                    >
                      {summary.paymentMethodLabel}
                    </Text>
                  </View>
                </View>
              </View>

              <View style={styles.dashDivider} />

              {/* Customer Details Card */}
              <View style={styles.custBox}>
                <Text style={styles.custHeader}>BILLED TO / DELIVERY</Text>
                <View style={styles.custRow}>
                  <UserSvg />
                  <Text style={styles.custName}>{customerName}</Text>
                </View>
                {customerPhone ? (
                  <View style={styles.custRow}>
                    <PhoneSvg />
                    <Text style={styles.custPhone}>{customerPhone}</Text>
                  </View>
                ) : null}
                <View style={[styles.custRow, { alignItems: 'flex-start' }]}>
                  <View style={{ marginTop: 2 }}>
                    <PinSvg />
                  </View>
                  <Text style={styles.custAddr}>{customerAddress}</Text>
                </View>
              </View>

              <View style={styles.dashDivider} />

              {/* Items Table */}
              <View style={styles.tableHeaderRow}>
                <Text style={[styles.thText, { flex: 3 }]}>ITEM</Text>
                <Text style={[styles.thText, { flex: 1, textAlign: 'center' }]}>QTY</Text>
                <Text style={[styles.thText, { flex: 1.4, textAlign: 'right' }]}>RATE</Text>
                <Text style={[styles.thText, { flex: 1.5, textAlign: 'right' }]}>TOTAL</Text>
              </View>
              <View style={styles.solidLine} />

              {items.map((it, idx) => {
                const itemTotal = (Number(it.price) || 0) * (Number(it.quantity) || 1);
                return (
                  <View
                    key={it.id || idx}
                    style={[styles.tableItemRow, idx % 2 === 1 && styles.tableItemAlt]}
                  >
                    <Text style={[styles.tdItemName, { flex: 3 }]}>
                      {idx + 1}. {it.name}
                    </Text>
                    <Text style={[styles.tdQty, { flex: 1 }]}>x{it.quantity}</Text>
                    <Text style={[styles.tdPrice, { flex: 1.4 }]}>₹{it.price}</Text>
                    <Text style={[styles.tdTotal, { flex: 1.5 }]}>₹{itemTotal}</Text>
                  </View>
                );
              })}

              <View style={styles.dashDivider} />

              {/* Billing Summary */}
              <View style={styles.metaRow}>
                <Text style={styles.summaryLabel}>Items Subtotal</Text>
                <Text style={styles.summaryValue}>₹{summary.itemsSubtotal}</Text>
              </View>
              {summary.deliveryFee > 0 && (
                <View style={styles.metaRow}>
                  <Text style={styles.summaryLabel}>Delivery Partner Fee</Text>
                  <Text style={styles.summaryValue}>₹{summary.deliveryFee}</Text>
                </View>
              )}
              {summary.taxAmount > 0 && (
                <View style={styles.metaRow}>
                  <Text style={styles.summaryLabel}>GST / Taxes</Text>
                  <Text style={styles.summaryValue}>₹{summary.taxAmount}</Text>
                </View>
              )}
              {summary.discountAmount > 0 && (
                <View style={styles.metaRow}>
                  <Text style={[styles.summaryLabel, { color: '#16A34A' }]}>Discount Applied</Text>
                  <Text style={[styles.summaryValue, { color: '#16A34A' }]}>-₹{summary.discountAmount}</Text>
                </View>
              )}

              <View style={styles.grandTotalBar}>
                <Text style={styles.grandTotalLabel}>GRAND TOTAL</Text>
                <Text style={styles.grandTotalVal}>₹{summary.grandTotal}</Text>
              </View>

              <View style={styles.dashDivider} />
              <View style={styles.brandFooterRow}>
                <Image source={RIDEHUB_BRAND_LOGO} style={styles.footerLogoMini} resizeMode="cover" />
                <View style={{ alignItems: 'center' }}>
                  <Text style={styles.paperFooter}>THANK YOU FOR ORDERING WITH RIDEHUB</Text>
                  <Text style={styles.paperFooterSub}>Verified Digital & Thermal POS Invoice</Text>
                </View>
              </View>
            </View>
          </ScrollView>

          {/* Hidden WebView for direct System / Bluetooth POS Printing */}
          <View style={{ height: 0, width: 0, opacity: 0, overflow: 'hidden' }}>
            {React.createElement(WebView as any, {
              ref: webViewRef,
              originWhitelist: ['*'],
              source: { html: receiptHtml },
              javaScriptEnabled: true,
              domStorageEnabled: true,
            })}
          </View>

          {/* Action Buttons using Generated 3D Icons */}
          <View style={styles.modalActions}>
            <TouchableOpacity
              style={styles.primaryPrintBtn}
              onPress={handleTriggerPrint}
              activeOpacity={0.85}
            >
              <View style={styles.actionIconChip}>
                <Image source={ICON_BILL_PRINTER} style={{ width: 20, height: 20 }} resizeMode="contain" />
              </View>
              <Text style={styles.primaryPrintBtnText}>Print Bill / Save PDF</Text>
            </TouchableOpacity>

            <View style={styles.secondaryActionsRow}>
              <TouchableOpacity
                style={styles.whatsAppBtn}
                onPress={handleShareWhatsApp}
                activeOpacity={0.85}
              >
                <View style={styles.actionIconChipSmall}>
                  <Image source={ICON_BILL_SHARE} style={{ width: 16, height: 16 }} resizeMode="contain" />
                </View>
                <Text style={styles.whatsAppBtnText}>WhatsApp Bill</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.copyBtn}
                onPress={handleShareText}
                activeOpacity={0.85}
              >
                <SharePosSvg />
                <Text style={styles.copyBtnText}>
                  {sharedNotification ? '✓ Shared!' : 'Share POS Bill'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.78)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 14,
  },
  cardContainer: {
    width: '100%',
    maxWidth: 440,
    maxHeight: '92%',
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.25,
    shadowRadius: 18,
    elevation: 12,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 10,
    backgroundColor: '#0057FF',
  },
  headerIconCircle: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.15,
    shadowRadius: 4,
    elevation: 3,
  },
  headerTitle: {
    fontSize: 15,
    fontWeight: '900',
    color: '#FFFFFF',
    letterSpacing: 0.6,
  },
  headerSub: {
    fontSize: 11,
    color: '#DBEAFE',
    marginTop: 1,
    fontWeight: '600',
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255, 255, 255, 0.22)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: 'bold',
  },
  scrollReceipt: {
    maxHeight: height * 0.68,
    backgroundColor: '#EFF4FA',
  },
  scrollReceiptContent: {
    padding: 10,
  },
  paperReceipt: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: '#DBEAFE',
    shadowColor: '#0057FF',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.07,
    shadowRadius: 8,
    elevation: 3,
  },
  brandBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#F0F7FF',
    borderRadius: 11,
    borderWidth: 1,
    borderColor: '#BFDBFE',
    paddingHorizontal: 10,
    paddingVertical: 7,
    marginBottom: 8,
  },
  brandLeftRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    flex: 1,
  },
  brandLogoImg: {
    width: 42,
    height: 42,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: '#0066FF',
  },
  brandWordmark: {
    fontSize: 17,
    fontWeight: '900',
    color: '#0057FF',
    letterSpacing: -0.2,
  },
  verifiedTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: '#E0F2FE',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 5,
    borderWidth: 1,
    borderColor: '#BAE6FD',
  },
  verifiedTagText: {
    fontSize: 9,
    fontWeight: '900',
    color: '#0284C7',
    letterSpacing: 0.4,
  },
  brandTagline: {
    fontSize: 8.5,
    fontWeight: '800',
    color: '#475569',
    letterSpacing: 0.9,
    marginTop: 2,
  },
  invoiceIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#E0F2FE',
  },
  paperHeader: {
    alignItems: 'center',
    marginBottom: 2,
  },
  storeTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  paperStoreName: {
    fontSize: 15,
    fontWeight: '900',
    color: '#0F172A',
    textAlign: 'center',
    letterSpacing: 0.4,
  },
  paperSub: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 2,
    textAlign: 'center',
  },
  paperPhone: {
    fontSize: 11,
    color: '#475569',
    fontWeight: '600',
    marginTop: 1,
  },
  tagBadge: {
    marginTop: 6,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 999,
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
  },
  tagBadgeText: {
    fontSize: 9.5,
    fontWeight: '900',
    color: '#0057FF',
    letterSpacing: 0.5,
  },
  dashDivider: {
    borderTopWidth: 1,
    borderColor: '#CBD5E1',
    borderStyle: 'dashed',
    marginVertical: 7,
  },
  solidLine: {
    borderTopWidth: 1,
    borderColor: '#E2E8F0',
    marginVertical: 5,
  },
  metaGrid: {
    gap: 4,
  },
  metaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginVertical: 1.5,
  },
  metaLabel: {
    fontSize: 11.5,
    color: '#64748B',
    fontWeight: '600',
  },
  metaValue: {
    fontSize: 11.5,
    color: '#0F172A',
    fontWeight: '800',
  },
  paymentBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 2.5,
    borderRadius: 6,
    borderWidth: 1,
  },
  paymentBadgeText: {
    fontSize: 10,
    fontWeight: '900',
  },
  custBox: {
    backgroundColor: '#F8FAFC',
    borderRadius: 9,
    padding: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 3,
  },
  custHeader: {
    fontSize: 9.5,
    fontWeight: '900',
    color: '#0057FF',
    marginBottom: 2,
    letterSpacing: 0.6,
  },
  custRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  custName: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0F172A',
    flex: 1,
  },
  custPhone: {
    fontSize: 11.5,
    color: '#334155',
    fontWeight: '600',
  },
  custAddr: {
    fontSize: 11,
    color: '#64748B',
    lineHeight: 15,
    flex: 1,
  },
  tableHeaderRow: {
    flexDirection: 'row',
    paddingVertical: 4,
  },
  thText: {
    fontSize: 10.5,
    fontWeight: '900',
    color: '#475569',
    letterSpacing: 0.4,
  },
  tableItemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 6,
    paddingHorizontal: 4,
    borderRadius: 5,
  },
  tableItemAlt: {
    backgroundColor: '#F8FAFC',
  },
  tdItemName: {
    fontSize: 12,
    fontWeight: '700',
    color: '#1E293B',
  },
  tdQty: {
    fontSize: 12,
    fontWeight: '800',
    color: '#0F172A',
    textAlign: 'center',
  },
  tdPrice: {
    fontSize: 11.5,
    color: '#64748B',
    textAlign: 'right',
  },
  tdTotal: {
    fontSize: 12,
    fontWeight: '900',
    color: '#0F172A',
    textAlign: 'right',
  },
  summaryLabel: {
    fontSize: 12,
    color: '#64748B',
    fontWeight: '600',
  },
  summaryValue: {
    fontSize: 12.5,
    color: '#0F172A',
    fontWeight: '800',
  },
  grandTotalBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#EFF6FF',
    borderWidth: 1.5,
    borderColor: '#93C5FD',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    marginTop: 8,
  },
  grandTotalLabel: {
    fontSize: 14,
    fontWeight: '900',
    color: '#0F172A',
    letterSpacing: 0.4,
  },
  grandTotalVal: {
    fontSize: 18,
    fontWeight: '900',
    color: '#0057FF',
  },
  brandFooterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 2,
  },
  footerLogoMini: {
    width: 22,
    height: 22,
    borderRadius: 6,
  },
  paperFooter: {
    fontSize: 10,
    fontWeight: '900',
    color: '#334155',
    letterSpacing: 0.3,
  },
  paperFooterSub: {
    fontSize: 9.5,
    color: '#94A3B8',
    marginTop: 1,
  },
  modalActions: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
    gap: 7,
  },
  primaryPrintBtn: {
    backgroundColor: '#0057FF',
    paddingVertical: 9,
    paddingHorizontal: 14,
    borderRadius: 11,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
    shadowColor: '#0057FF',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.28,
    shadowRadius: 6,
    elevation: 4,
  },
  actionIconChip: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionIconChipSmall: {
    width: 24,
    height: 24,
    borderRadius: 7,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryPrintBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '900',
    letterSpacing: 0.4,
  },
  secondaryActionsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  whatsAppBtn: {
    flex: 1,
    backgroundColor: '#10B981',
    paddingVertical: 9,
    paddingHorizontal: 10,
    borderRadius: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  whatsAppBtnText: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '800',
  },
  copyBtn: {
    flex: 1,
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    paddingVertical: 9,
    paddingHorizontal: 10,
    borderRadius: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  copyBtnText: {
    color: '#0057FF',
    fontSize: 12.5,
    fontWeight: '800',
  },
});

export default BillPrintModal;
