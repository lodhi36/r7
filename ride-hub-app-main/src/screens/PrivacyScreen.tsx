import React, { useContext } from 'react';
import { ScrollView, Text, StyleSheet, View, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ThemeContext } from '../context/ThemeContext';
import { AuthContext } from '../context/AuthContext';
import { colors } from '../theme/colors';

const PrivacyScreen = ({ navigation, route }: any) => {
  const { theme } = useContext(ThemeContext);
  const { user } = useContext(AuthContext);
  const isDark = theme === 'dark';
  const currentColors = isDark ? colors.dark : colors.light;

  const paramRole = String(route?.params?.role || '').toUpperCase();
  const userRole = String(user?.role || '').toLowerCase();
  const isRider =
    paramRole === 'DELIVERY' ||
    paramRole === 'RIDER' ||
    (!paramRole && ['rider', 'delivery_partner', 'delivery'].includes(userRole));
  const isSupplier =
    paramRole === 'SUPPLIER' ||
    paramRole === 'STORE' ||
    paramRole === 'RESTAURANT' ||
    (!paramRole && ['supplier', 'seller_partner', 'restaurant', 'provider'].includes(userRole));

  if (isRider) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: isDark ? '#0F172A' : '#FFFFFF' }]} edges={['bottom']}>
        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          <Text style={[styles.title, { color: isDark ? '#F8FAFC' : '#0F172A', marginBottom: 4 }]}>
            Privacy Policy – Rider (Delivery Partner)
          </Text>
          <Text style={styles.metaSubtitle}>
            ridehubmultivender • Bhopal, Madhya Pradesh • Effective Date: 11 December 2026
          </Text>

          <Text style={[styles.bodyText, { color: isDark ? '#CBD5E1' : '#334155', marginBottom: 14 }]}>
            This policy applies to all Riders (Delivery Partners) who use our ridehubmultivender Rider App. It explains what information we collect from you, why we collect it, how long we retain it, and what rights you have. By signing up and giving consent in the app, you agree to this policy.
          </Text>

          <Text style={styles.riderSectionTitle}>1. Information We Collect from You</Text>
          <Text style={[styles.bodyText, { color: isDark ? '#CBD5E1' : '#334155' }]}>
            • <Text style={styles.bold}>Identity Information:</Text> Your name, mobile number, and address.{'\n'}
            • <Text style={styles.bold}>Login Credentials:</Text> Mobile number and encrypted password.{'\n'}
            • <Text style={styles.bold}>Documents & Vehicle KYC:</Text> Driving Licence, identity documents such as Aadhaar/PAN, vehicle RC number, and Insurance details uploaded by you in the app.{'\n'}
            • <Text style={styles.bold}>Photo & Selfie:</Text> Your profile photo and live selfie taken for identity verification.{'\n'}
            • <Text style={styles.bold}>Payment Information:</Text> Your UPI ID or bank account details where your earnings are transferred.{'\n'}
            • <Text style={styles.bold}>Live Location:</Text> Your location, only while you keep Duty ON in the app.{'\n'}
            • <Text style={styles.bold}>Order & Performance Records:</Text> Your completed deliveries, pickup/delivery timestamps, duty hours, and customer/store ratings.{'\n'}
            • <Text style={styles.bold}>In-App Chat & Support:</Text> Chat and complaint records with customers, stores, or the support team (for safety and dispute resolution).{'\n'}
            • <Text style={styles.bold}>Device & Technical Information:</Text> Device ID, IP address, crash logs, and notification token (FCM) so you receive new order alerts on time.{'\n'}
            • <Text style={styles.bold}>App Permissions:</Text> Camera (for live selfie/KYC), Storage/Gallery (for uploading documents), Location (for nearby orders and navigation while Duty is ON), and Notifications (for order alerts).
          </Text>

          <Text style={styles.riderSectionTitle}>2. Live & Background Location</Text>
          <View style={[styles.highlightBox, { backgroundColor: isDark ? '#064E3B' : '#ECFDF5', borderLeftColor: '#16A34A' }]}>
            <Text style={[styles.bodyText, { color: isDark ? '#D1FAE5' : '#065F46' }]}>
              We collect your live location only when you turn Duty ON. While Duty is ON, even if you minimize the app or your phone screen is off (in the background), live location may still be collected so you can receive nearby orders and customers can track their delivery. As soon as you turn Duty OFF, background and live location collection stops immediately.
            </Text>
          </View>
          <Text style={[styles.bodyText, { color: isDark ? '#CBD5E1' : '#334155', marginTop: 8 }]}>
            Location is used to show nearby orders, provide navigation to customers and suppliers, allow customers to track deliveries, and ensure safety. You can disable location permission in your phone settings, but you will not be able to accept orders while it is disabled.
          </Text>

          <Text style={styles.riderSectionTitle}>3. How Your Information Is Used</Text>
          <Text style={[styles.bodyText, { color: isDark ? '#CBD5E1' : '#334155' }]}>
            • To create your account, enable login, and verify your identity using documents and selfie.{'\n'}
            • To assign nearby orders, complete deliveries, and transfer your earnings to your UPI ID or bank account.{'\n'}
            • To provide customer support, resolve complaints, and send important order notifications.{'\n'}
            • To prevent fraud and ensure the safety of customers, stores, and riders.
          </Text>

          <Text style={styles.riderSectionTitle}>4. Who Your Information Is Shared With</Text>
          <Text style={[styles.bodyText, { color: isDark ? '#CBD5E1' : '#334155' }]}>
            • <Text style={styles.bold}>With Customers:</Text> Your name, photo, and live location during duty so they can track their delivery.{'\n'}
            • <Text style={styles.bold}>With Suppliers (Stores):</Text> Your name and photo so the order is handed over to the right rider.{'\n'}
            • <Text style={styles.bold}>With Payment Services:</Text> Your UPI ID or bank details solely to process your payouts.{'\n'}
            • <Text style={styles.bold}>With Technical & Map Services:</Text> Necessary data is shared with trusted technical partners for navigation (Maps), app notifications, and server hosting; they are prohibited from using this data for any other purpose.{'\n'}
            • <Text style={styles.bold}>With Government Authorities or Police:</Text> Only when required by applicable law.{'\n\n'}
            Your documents and selfie are never shown to customers or suppliers. We do not sell your personal information to anyone.
          </Text>

          <Text style={styles.riderSectionTitle}>5. How Long We Retain Your Information</Text>
          <Text style={[styles.bodyText, { color: isDark ? '#CBD5E1' : '#334155' }]}>
            • <Text style={styles.bold}>Profile, documents, photo, and selfie:</Text> As long as your account remains active.{'\n'}
            • <Text style={styles.bold}>Location and app technical records:</Text> At least one year, as required by law.{'\n'}
            • <Text style={styles.bold}>Payment and delivery records:</Text> For the duration required under tax and accounting laws.{'\n'}
            • <Text style={styles.bold}>After account deletion:</Text> Except for the legal records mentioned above, your remaining data is deleted within 90 days. You will be notified at least 48 hours before deletion.
          </Text>

          <Text style={styles.riderSectionTitle}>6. Security of Your Information</Text>
          <Text style={[styles.bodyText, { color: isDark ? '#CBD5E1' : '#334155' }]}>
            Your password is stored in encrypted form and is not visible even to us. Your documents are stored on secure servers and only authorized personnel can view them for verification. We make every effort to keep your data safe. If any data security incident ever occurs, we will notify you.
          </Text>

          <Text style={styles.riderSectionTitle}>7. Your Rights</Text>
          <Text style={[styles.bodyText, { color: isDark ? '#CBD5E1' : '#334155' }]}>
            • Right to access your information and request correction of inaccuracies.{'\n'}
            • Right to withdraw your consent at any time and request deletion of your account and data.{'\n'}
            • Right to file a grievance regarding your personal information.{'\n\n'}
            To delete your account or withdraw consent, go to Settings → Delete Account in the app. If you have already uninstalled the app, you can also email our support address (ridehub24.in@gmail.com) with your registered mobile number to request account and data deletion. After withdrawing consent, you will not be able to accept orders on the app.
          </Text>

          <Text style={styles.riderSectionTitle}>8. Age Requirement</Text>
          <Text style={[styles.bodyText, { color: isDark ? '#CBD5E1' : '#334155' }]}>
            You must be at least 18 years old to become a Rider. We do not knowingly collect information from individuals under 18 years of age.
          </Text>

          <Text style={styles.riderSectionTitle}>9. Changes to This Policy</Text>
          <Text style={[styles.bodyText, { color: isDark ? '#CBD5E1' : '#334155' }]}>
            We may update this policy from time to time. We will notify you in the app whenever any major changes are made.
          </Text>

          <Text style={styles.riderSectionTitle}>10. Grievances & Contact (Grievance Officer)</Text>
          <Text style={[styles.bodyText, { color: isDark ? '#CBD5E1' : '#334155', marginBottom: 8 }]}>
            For any questions or complaints regarding your information, please contact our Grievance Officer:
          </Text>
          <View style={[styles.grievanceCard, { backgroundColor: isDark ? '#1E293B' : '#F8FAFC', borderColor: isDark ? '#334155' : '#E2E8F0' }]}>
            <Text style={[styles.bodyText, { color: isDark ? '#F8FAFC' : '#0F172A' }]}>
              <Text style={styles.bold}>Company:</Text> ridehubmultivender{'\n'}
              <Text style={styles.bold}>Grievance Officer:</Text> Sachin Lodhi{'\n'}
              <Text style={styles.bold}>Address:</Text> Karond Chauraha, Pooja City Colony, Bhopal, Madhya Pradesh{'\n'}
              <Text style={styles.bold}>Email:</Text> ridehub24.in@gmail.com  |  <Text style={styles.bold}>Phone:</Text> 90399 78452{'\n'}
              <Text style={styles.bold}>Response Time:</Text> We will acknowledge your complaint within 48 hours and make every effort to resolve it within 15 to 30 days.
            </Text>
          </View>
        </ScrollView>
      </SafeAreaView>
    );
  }

  if (isSupplier) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: isDark ? '#0F172A' : '#FFFFFF' }]} edges={['bottom']}>
        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          <Text style={[styles.title, { color: isDark ? '#F8FAFC' : '#0F172A', marginBottom: 4 }]}>
            Privacy Policy – Supplier (Store)
          </Text>
          <Text style={styles.metaSubtitle}>
            ridehubmultivender • Bhopal, Madhya Pradesh • Effective Date: 11 December 2026
          </Text>

          <Text style={[styles.bodyText, { color: isDark ? '#CBD5E1' : '#334155', marginBottom: 14 }]}>
            This policy applies to all Suppliers (Store owners) who use our ridehubmultivender Supplier App. It explains what information we collect from you, why we collect it, how long we retain it, and what rights you have. By signing up and giving consent in the app, you agree to this policy.
          </Text>

          <Text style={styles.riderSectionTitle}>1. Information We Collect from You</Text>
          <Text style={[styles.bodyText, { color: isDark ? '#CBD5E1' : '#334155' }]}>
            • <Text style={styles.bold}>Identity Information:</Text> Your name and mobile number.{'\n'}
            • <Text style={styles.bold}>Login Credentials:</Text> Mobile number and encrypted password.{'\n'}
            • <Text style={styles.bold}>Store Information:</Text> Store name, store and product/menu photos, and store location.{'\n'}
            • <Text style={styles.bold}>Business Documents:</Text> Your Food Licence (FSSAI), GST, PAN, or other verification documents uploaded by you in the app.{'\n'}
            • <Text style={styles.bold}>Payment Information:</Text> Your UPI ID or bank account details where your order payouts are transferred.{'\n'}
            • <Text style={styles.bold}>Order Information:</Text> Orders received at your store and related details.{'\n'}
            • <Text style={styles.bold}>In-App Chat & Support:</Text> Chat and complaint records with customers, riders, or the support team.{'\n'}
            • <Text style={styles.bold}>Device & Technical Information:</Text> Device ID, IP address, crash logs, and notification token (FCM), which are necessary to run the app smoothly and send new order alerts.{'\n'}
            • <Text style={styles.bold}>App Permissions:</Text> Camera/Storage (for uploading store/product photos and business documents), Location (for setting accurate store location), and Notifications (for new order alerts).
          </Text>

          <Text style={styles.riderSectionTitle}>2. Store Location</Text>
          <View style={[styles.highlightBox, { backgroundColor: isDark ? '#064E3B' : '#ECFDF5', borderLeftColor: '#16A34A' }]}>
            <Text style={[styles.bodyText, { color: isDark ? '#D1FAE5' : '#065F46' }]}>
              We only collect your store location so customers can discover your store and riders can navigate to your store. We do not track your personal location.
            </Text>
          </View>

          <Text style={styles.riderSectionTitle}>3. How Your Information Is Used</Text>
          <Text style={[styles.bodyText, { color: isDark ? '#CBD5E1' : '#334155' }]}>
            • To create your account, enable login, and verify your store using business documents.{'\n'}
            • To display your store and products to customers on the app.{'\n'}
            • To send you orders, help riders navigate to your store, and transfer payouts to your UPI ID or bank account.{'\n'}
            • To provide support, resolve complaints, and send important order notifications.{'\n'}
            • To prevent fraud and keep the app secure.
          </Text>

          <Text style={styles.riderSectionTitle}>4. Who Your Information Is Shared With</Text>
          <Text style={[styles.bodyText, { color: isDark ? '#CBD5E1' : '#334155' }]}>
            • <Text style={styles.bold}>With Customers:</Text> Store name, store/product photos, and store location.{'\n'}
            • <Text style={styles.bold}>With Riders (Delivery Partners):</Text> Store name, location, and mobile number when needed, solely for order pickup.{'\n'}
            • <Text style={styles.bold}>With Payment Services:</Text> Your UPI ID or bank details solely to process your payouts.{'\n'}
            • <Text style={styles.bold}>With Technical & Map Services:</Text> Necessary data is shared with trusted technical partners for displaying store location/map, sending order notifications, and server hosting; they are prohibited from using this data for any other purpose.{'\n'}
            • <Text style={styles.bold}>With Government Authorities or Police:</Text> Only when required by applicable law.{'\n\n'}
            Your business documents and password are never shown to customers or riders. We do not sell your personal information to anyone.
          </Text>

          <Text style={styles.riderSectionTitle}>5. How Long We Retain Your Information</Text>
          <Text style={[styles.bodyText, { color: isDark ? '#CBD5E1' : '#334155' }]}>
            • <Text style={styles.bold}>Profile, store information, and business documents:</Text> As long as your account remains active.{'\n'}
            • <Text style={styles.bold}>App technical records:</Text> At least one year, as required by law.{'\n'}
            • <Text style={styles.bold}>Payment and order records:</Text> For the duration required under tax and accounting laws.{'\n'}
            • <Text style={styles.bold}>After account deletion:</Text> Except for the legal records mentioned above, your remaining data is deleted within 90 days. You will be notified at least 48 hours before deletion.
          </Text>

          <Text style={styles.riderSectionTitle}>6. Security of Your Information</Text>
          <Text style={[styles.bodyText, { color: isDark ? '#CBD5E1' : '#334155' }]}>
            Your password is stored in encrypted form and is not visible even to us. Your documents are stored on secure servers and only authorized personnel can view them for verification. We make every effort to keep your data safe. If any data security incident ever occurs, we will notify you.
          </Text>

          <Text style={styles.riderSectionTitle}>7. Your Rights</Text>
          <Text style={[styles.bodyText, { color: isDark ? '#CBD5E1' : '#334155' }]}>
            • Right to access your information and request correction of inaccuracies.{'\n'}
            • Right to withdraw your consent at any time and request deletion of your account and data.{'\n'}
            • Right to file a grievance regarding your personal information.{'\n\n'}
            To delete your account or withdraw consent, go to Settings → Delete Account in the app. If you have already uninstalled the app, you can also email our support address (ridehub24.in@gmail.com) with your registered mobile number to request account and data deletion. After withdrawing consent, you will not be able to accept orders on the app.
          </Text>

          <Text style={styles.riderSectionTitle}>8. Age Requirement</Text>
          <Text style={[styles.bodyText, { color: isDark ? '#CBD5E1' : '#334155' }]}>
            You must be at least 18 years old to become a Supplier. We do not knowingly collect information from individuals under 18 years of age.
          </Text>

          <Text style={styles.riderSectionTitle}>9. Changes to This Policy</Text>
          <Text style={[styles.bodyText, { color: isDark ? '#CBD5E1' : '#334155' }]}>
            We may update this policy from time to time. We will notify you in the app whenever any major changes are made.
          </Text>

          <Text style={styles.riderSectionTitle}>10. Grievances & Contact (Grievance Officer)</Text>
          <Text style={[styles.bodyText, { color: isDark ? '#CBD5E1' : '#334155', marginBottom: 8 }]}>
            For any questions or complaints regarding your information, please contact our Grievance Officer:
          </Text>
          <View style={[styles.grievanceCard, { backgroundColor: isDark ? '#1E293B' : '#F8FAFC', borderColor: isDark ? '#334155' : '#E2E8F0' }]}>
            <Text style={[styles.bodyText, { color: isDark ? '#F8FAFC' : '#0F172A' }]}>
              <Text style={styles.bold}>Company:</Text> ridehubmultivender{'\n'}
              <Text style={styles.bold}>Grievance Officer:</Text> Sachin Lodhi{'\n'}
              <Text style={styles.bold}>Address:</Text> Karond Chauraha, Pooja City Colony, Bhopal, Madhya Pradesh{'\n'}
              <Text style={styles.bold}>Email:</Text> ridehub24.in@gmail.com  |  <Text style={styles.bold}>Phone:</Text> 90399 78452{'\n'}
              <Text style={styles.bold}>Response Time:</Text> We will acknowledge your complaint within 48 hours and make every effort to resolve it within 15 to 30 days.
            </Text>
          </View>
        </ScrollView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: isDark ? '#0F172A' : '#FFFFFF' }]} edges={['bottom']}>
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <Text style={[styles.title, { color: isDark ? '#F8FAFC' : '#0F172A', marginBottom: 4 }]}>
          Privacy Policy – Customer (User)
        </Text>
        <Text style={styles.metaSubtitle}>
          ridehubmultivender • Bhopal, Madhya Pradesh • Effective Date: 11 December 2026
        </Text>

        <Text style={[styles.bodyText, { color: isDark ? '#CBD5E1' : '#334155', marginBottom: 14 }]}>
          This policy applies to all Customers who use our ridehubmultivender Customer App. It explains what information we collect from you, why we collect it, how long we retain it, and what rights you have. By signing up and giving consent in the app, you agree to this policy.
        </Text>

        <Text style={styles.riderSectionTitle}>1. Information We Collect from You</Text>
        <Text style={[styles.bodyText, { color: isDark ? '#CBD5E1' : '#334155' }]}>
          • <Text style={styles.bold}>Identity Information:</Text> Your name and profile photo.{'\n'}
          • <Text style={styles.bold}>Login Credentials:</Text> Mobile number and encrypted password.{'\n'}
          • <Text style={styles.bold}>Address & Location:</Text> Your delivery address and current location (only while using the app, to display nearby stores and ensure accurate delivery; we do not track your location in the background).{'\n'}
          • <Text style={styles.bold}>Payment Information:</Text> Details of UPI payments, such as payment amount, transaction ID, and payment status.{'\n'}
          • <Text style={styles.bold}>Order Information:</Text> Your order history and related details.{'\n'}
          • <Text style={styles.bold}>Reviews, Ratings & Chat:</Text> Reviews/ratings posted for products or stores, and chat records with customer support, riders, or stores.{'\n'}
          • <Text style={styles.bold}>Device & Technical Information:</Text> Device ID, IP address, crash logs, and notification token (FCM), which are necessary to run the app smoothly and send order alerts.{'\n'}
          • <Text style={styles.bold}>App Permissions:</Text> Location (for nearby stores and delivery address), Camera/Storage (if you upload a profile photo or support photo), and Notifications (for order status alerts).
        </Text>

        <Text style={styles.riderSectionTitle}>2. Payments</Text>
        <View style={[styles.highlightBox, { backgroundColor: isDark ? '#064E3B' : '#ECFDF5', borderLeftColor: '#16A34A' }]}>
          <Text style={[styles.bodyText, { color: isDark ? '#D1FAE5' : '#065F46' }]}>
            Your UPI payment is processed through a secure payment service. We never collect or store your UPI PIN, banking password, or confidential bank account credentials.
          </Text>
        </View>

        <Text style={styles.riderSectionTitle}>3. How Your Information Is Used</Text>
        <Text style={[styles.bodyText, { color: isDark ? '#CBD5E1' : '#334155' }]}>
          • To create your account and enable login.{'\n'}
          • To accept your orders, show nearby stores, and deliver orders to the right address.{'\n'}
          • To process your payments and issue refunds.{'\n'}
          • To share order updates and delivery status with you.{'\n'}
          • To provide customer support, resolve complaints, and send important notifications.{'\n'}
          • To prevent fraud and keep the app secure.
        </Text>

        <Text style={styles.riderSectionTitle}>4. Who Your Information Is Shared With</Text>
        <Text style={[styles.bodyText, { color: isDark ? '#CBD5E1' : '#334155' }]}>
          • <Text style={styles.bold}>With Riders (Delivery Partners):</Text> Your name, address, and order details solely to complete delivery.{'\n'}
          • <Text style={styles.bold}>With Suppliers (Stores):</Text> Your name and order details so they can prepare your order.{'\n'}
          • <Text style={styles.bold}>With Payment Services:</Text> Only the information needed to complete payments and process refunds.{'\n'}
          • <Text style={styles.bold}>With Technical & Map Services:</Text> Necessary data is shared with trusted technical partners for showing accurate addresses/maps, sending order notifications, and server hosting; they are prohibited from using this data for any other purpose.{'\n'}
          • <Text style={styles.bold}>With Government Authorities or Police:</Text> Only when required by applicable law.{'\n\n'}
          We do not sell your personal information to anyone.
        </Text>

        <Text style={styles.riderSectionTitle}>5. How Long We Retain Your Information</Text>
        <Text style={[styles.bodyText, { color: isDark ? '#CBD5E1' : '#334155' }]}>
          • <Text style={styles.bold}>Profile, photo, and address:</Text> As long as your account remains active.{'\n'}
          • <Text style={styles.bold}>App technical records:</Text> At least one year, as required by law.{'\n'}
          • <Text style={styles.bold}>Payment and order records:</Text> For the duration required under tax and accounting laws.{'\n'}
          • <Text style={styles.bold}>After account deletion:</Text> Except for the legal records mentioned above, your remaining data is deleted within 90 days. You will be notified at least 48 hours before deletion.
        </Text>

        <Text style={styles.riderSectionTitle}>6. Security of Your Information</Text>
        <Text style={[styles.bodyText, { color: isDark ? '#CBD5E1' : '#334155' }]}>
          Your password is stored in encrypted form and is not visible even to us. Your information is stored on secure servers and only authorized personnel can access it. We make every effort to keep your data safe. If any data security incident ever occurs, we will notify you.
        </Text>

        <Text style={styles.riderSectionTitle}>7. Your Rights</Text>
        <Text style={[styles.bodyText, { color: isDark ? '#CBD5E1' : '#334155' }]}>
          • Right to access your information and request correction of inaccuracies.{'\n'}
          • Right to withdraw your consent at any time and request deletion of your account and data.{'\n'}
          • Right to file a grievance regarding your personal information.{'\n\n'}
          To delete your account or withdraw consent, go to Settings → Delete Account in the app. If you have already uninstalled the app, you can also email our support address (ridehub24.in@gmail.com) with your registered mobile number to request account and data deletion. After withdrawing consent, you will not be able to place orders on the app.
        </Text>

        <Text style={styles.riderSectionTitle}>8. Age Requirement</Text>
        <Text style={[styles.bodyText, { color: isDark ? '#CBD5E1' : '#334155' }]}>
          This app is intended for individuals aged 18 years or older. We do not knowingly collect information from individuals under 18 years of age.
        </Text>

        <Text style={styles.riderSectionTitle}>9. Changes to This Policy</Text>
        <Text style={[styles.bodyText, { color: isDark ? '#CBD5E1' : '#334155' }]}>
          We may update this policy from time to time. We will notify you in the app whenever any major changes are made.
        </Text>

        <Text style={styles.riderSectionTitle}>10. Grievances & Contact (Grievance Officer)</Text>
        <Text style={[styles.bodyText, { color: isDark ? '#CBD5E1' : '#334155', marginBottom: 8 }]}>
          For any questions or complaints regarding your information, please contact our Grievance Officer:
        </Text>
        <View style={[styles.grievanceCard, { backgroundColor: isDark ? '#1E293B' : '#F8FAFC', borderColor: isDark ? '#334155' : '#E2E8F0' }]}>
          <Text style={[styles.bodyText, { color: isDark ? '#F8FAFC' : '#0F172A' }]}>
            <Text style={styles.bold}>Company:</Text> ridehubmultivender{'\n'}
            <Text style={styles.bold}>Grievance Officer:</Text> Sachin Lodhi{'\n'}
            <Text style={styles.bold}>Address:</Text> Karond Chauraha, Pooja City Colony, Bhopal, Madhya Pradesh{'\n'}
            <Text style={styles.bold}>Email:</Text> ridehub24.in@gmail.com  |  <Text style={styles.bold}>Phone:</Text> 90399 78452{'\n'}
            <Text style={styles.bold}>Response Time:</Text> We will acknowledge your complaint within 48 hours and make every effort to resolve it within 15 to 30 days.
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollContent: {
    padding: 20,
  },
  title: {
    fontSize: 22,
    fontWeight: 'bold',
    marginBottom: 16,
  },
  headerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  backBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: '800',
  },
  metaSubtitle: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#16A34A',
    marginBottom: 12,
  },
  riderSectionTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#15803D',
    marginTop: 16,
    marginBottom: 6,
  },
  highlightBox: {
    padding: 12,
    borderRadius: 10,
    borderLeftWidth: 4,
  },
  grievanceCard: {
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 20,
  },
  bold: {
    fontWeight: '700',
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    marginTop: 16,
    marginBottom: 8,
  },
  bodyText: {
    fontSize: 14.5,
    lineHeight: 22,
  },
});

export default PrivacyScreen;
