import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  Modal,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  Dimensions,
  SafeAreaView,
  Animated,
  Easing,
} from 'react-native';
import Svg, { Defs, LinearGradient as SvgLinearGradient, Rect, Stop } from 'react-native-svg';
import axios from 'axios';
import { BASE_URL as API_BASE_URL } from '../config/apiConfig';
import { useTheme } from '../context/ThemeContext';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

export interface HindiTermsModalProps {
  visible: boolean;
  role: 'customer' | 'rider' | 'supplier' | 'delivery_partner' | 'seller_partner';
  userId?: string;
  defaultName?: string;
  onAccept: (consentData: { signedName: string; clausesAccepted: string[]; version: string; language?: string }) => void;
  onClose?: () => void;
}

interface ClauseItem {
  clauseId: string;
  order: number;
  icon?: string;
  title: string;
  titleHi?: string;
  content: string;
  contentHi?: string;
  isMandatory: boolean;
}

interface TermsSet {
  title: string;
  titleHi: string;
  subtitle: string;
  subtitleHi: string;
  clauses: ClauseItem[];
}

const ALL_TERMS: Record<string, TermsSet> = {
  customer: {
    title: 'Customer Terms & Conditions',
    titleHi: 'Customer Terms & Conditions',
    subtitle: 'Last updated: 8 December 2026',
    subtitleHi: 'Last updated: 8 December 2026',
    clauses: [
      {
        clauseId: 'cust_1_account',
        order: 1,
        icon: '🛡️',
        title: '1. Account & Eligibility',
        titleHi: '1. Account & Eligibility',
        content: 'To create an account and place orders on the app, you must agree to the following:\n• You must be at least 18 years old. If you are under 18, you may use the app only under the supervision of your parent or legal guardian.\n• Provide your accurate name, mobile number, email, and delivery address during registration, and keep them updated.\n• Use only your own account. Do not share your login or password with anyone else.\n• You are responsible for all orders and activities carried out through your account.\nIf any information appears inaccurate, incomplete, or fraudulent, we may refuse, suspend, or close your account without prior notice.',
        contentHi: 'To create an account and place orders on the app, you must agree to the following:\n• You must be at least 18 years old. If you are under 18, you may use the app only under the supervision of your parent or legal guardian.\n• Provide your accurate name, mobile number, email, and delivery address during registration, and keep them updated.\n• Use only your own account. Do not share your login or password with anyone else.\n• You are responsible for all orders and activities carried out through your account.\nIf any information appears inaccurate, incomplete, or fraudulent, we may refuse, suspend, or close your account without prior notice.',
        isMandatory: true,
      },
      {
        clauseId: 'cust_2_platform',
        order: 2,
        icon: '🏪',
        title: '2. Role of the Platform',
        titleHi: '2. Role of the Platform',
        content: 'RideHub Multivendor is a multi-vendor marketplace platform connecting you with local suppliers/stores (such as food, grocery, fruits, vegetables, fashion, and other goods) and independent delivery riders. Primary responsibility for the quality, freshness, quantity, expiry date, packaging, and legal compliance of products listed on the platform rests with the respective supplier.',
        contentHi: 'RideHub Multivendor is a multi-vendor marketplace platform connecting you with local suppliers/stores (such as food, grocery, fruits, vegetables, fashion, and other goods) and independent delivery riders. Primary responsibility for the quality, freshness, quantity, expiry date, packaging, and legal compliance of products listed on the platform rests with the respective supplier.',
        isMandatory: true,
      },
      {
        clauseId: 'cust_3_orders',
        order: 3,
        icon: '🛒',
        title: '3. Ordering & Pricing',
        titleHi: '3. Ordering & Pricing',
        content: '• Full details of item prices, delivery fees, packaging charges, and applicable taxes are displayed in the app before you confirm an order.\n• Based on stock availability, a supplier may accept or reject your order. If an order is rejected after online payment, your amount will be refunded.\n• In case of a technical error or incorrect pricing display, we reserve the right to cancel the order.',
        contentHi: '• Full details of item prices, delivery fees, packaging charges, and applicable taxes are displayed in the app before you confirm an order.\n• Based on stock availability, a supplier may accept or reject your order. If an order is rejected after online payment, your amount will be refunded.\n• In case of a technical error or incorrect pricing display, we reserve the right to cancel the order.',
        isMandatory: true,
      },
      {
        clauseId: 'cust_4_payment_cod',
        order: 4,
        icon: '💳',
        title: '4. Payments & Cash on Delivery (if available)',
        titleHi: '4. Payments & Cash on Delivery (if available)',
        content: 'You may pay using the online payment methods available in the app (UPI, card, wallet) or Cash on Delivery (COD).\n• When choosing Cash on Delivery, you must pay the exact and full amount to the rider at the time of delivery.\n• Repeatedly refusing COD orders, placing fake orders, or causing payment issues may result in disabling your COD option or suspending your account.',
        contentHi: 'You may pay using the online payment methods available in the app (UPI, card, wallet) or Cash on Delivery (COD).\n• When choosing Cash on Delivery, you must pay the exact and full amount to the rider at the time of delivery.\n• Repeatedly refusing COD orders, placing fake orders, or causing payment issues may result in disabling your COD option or suspending your account.',
        isMandatory: true,
      },
      {
        clauseId: 'cust_5_delivery_conduct',
        order: 5,
        icon: '📦',
        title: '5. Delivery & Conduct',
        titleHi: '5. Delivery & Conduct',
        content: 'When receiving an order, you agree to:\n• Provide an accurate delivery address, landmark, and active mobile number so the rider can arrive on time.\n• Verify the delivery OTP or confirmation when requested by the rider upon handover.\n• Treat delivery riders, suppliers, and our support team with courtesy and respect.\n• Check the condition and quantity of items at the time of delivery.',
        contentHi: 'When receiving an order, you agree to:\n• Provide an accurate delivery address, landmark, and active mobile number so the rider can arrive on time.\n• Verify the delivery OTP or confirmation when requested by the rider upon handover.\n• Treat delivery riders, suppliers, and our support team with courtesy and respect.\n• Check the condition and quantity of items at the time of delivery.',
        isMandatory: true,
      },
      {
        clauseId: 'cust_6_cancellation',
        order: 6,
        icon: '🔄',
        title: '6. Order Cancellation',
        titleHi: '6. Order Cancellation',
        content: 'Orders may be canceled according to app rules before the supplier accepts or packs them. After an order is prepared, packed, or dispatched with a rider, cancellation may incur a cancellation fee or may not be eligible for a refund, unless there is a genuine and serious reason. If you are unavailable at the address or do not answer calls during delivery, the order may be marked canceled.',
        contentHi: 'Orders may be canceled according to app rules before the supplier accepts or packs them. After an order is prepared, packed, or dispatched with a rider, cancellation may incur a cancellation fee or may not be eligible for a refund, unless there is a genuine and serious reason. If you are unavailable at the address or do not answer calls during delivery, the order may be marked canceled.',
        isMandatory: true,
      },
      {
        clauseId: 'cust_7_refund',
        order: 7,
        icon: '💰',
        title: '7. Returns, Replacements & Refunds',
        titleHi: '7. Returns, Replacements & Refunds',
        content: '• If you receive an incorrect, missing, spoiled, or damaged item, submit a complaint with photo/proof within the time limit specified in the app.\n• If verified during review, a replacement or refund (to your original payment mode or app wallet, as per policy) will be processed.\n• Opened, used, or perishable items (such as prepared food, milk, fruits, and vegetables) without a valid reason are not eligible for return or refund.',
        contentHi: '• If you receive an incorrect, missing, spoiled, or damaged item, submit a complaint with photo/proof within the time limit specified in the app.\n• If verified during review, a replacement or refund (to your original payment mode or app wallet, as per policy) will be processed.\n• Opened, used, or perishable items (such as prepared food, milk, fruits, and vegetables) without a valid reason are not eligible for return or refund.',
        isMandatory: true,
      },
      {
        clauseId: 'cust_8_offers',
        order: 8,
        icon: '🎁',
        title: '8. Offers, Coupons & Wallet (if available)',
        titleHi: '8. Offers, Coupons & Wallet (if available)',
        content: 'Promo codes, discounts, and cashback offers available on the app are subject to their respective terms and validity. Creating multiple fake accounts by the same individual to misuse offers is prohibited. Doing so may lead to cancellation of the offer and suspension of the account.',
        contentHi: 'Promo codes, discounts, and cashback offers available on the app are subject to their respective terms and validity. Creating multiple fake accounts by the same individual to misuse offers is prohibited. Doing so may lead to cancellation of the offer and suspension of the account.',
        isMandatory: true,
      },
      {
        clauseId: 'cust_9_prohibited',
        order: 9,
        icon: '🚫',
        title: '9. Prohibited Activities',
        titleHi: '9. Prohibited Activities',
        content: 'While using the app, you must not:\n• Place fake orders, file false complaints, or attempt to claim refunds fraudulently.\n• Order illegal, hazardous, or prohibited items.\n• Misuse the personal information of a rider or supplier, or contact them for any purpose unrelated to the order.\n• Harass, threaten, abuse, or discriminate against anyone.\n• Harm the platform reputation, app code, or technology in any manner.',
        contentHi: 'While using the app, you must not:\n• Place fake orders, file false complaints, or attempt to claim refunds fraudulently.\n• Order illegal, hazardous, or prohibited items.\n• Misuse the personal information of a rider or supplier, or contact them for any purpose unrelated to the order.\n• Harass, threaten, abuse, or discriminate against anyone.\n• Harm the platform reputation, app code, or technology in any manner.',
        isMandatory: true,
      },
      {
        clauseId: 'cust_10_rating',
        order: 10,
        icon: '⭐',
        title: '10. Ratings & Reviews',
        titleHi: '10. Ratings & Reviews',
        content: 'After an order is completed, you may rate and review the supplier, product, and delivery rider. Your reviews must be honest and respectful. We may remove abusive language, fake feedback, or spam reviews without prior notice.',
        contentHi: 'After an order is completed, you may rate and review the supplier, product, and delivery rider. Your reviews must be honest and respectful. We may remove abusive language, fake feedback, or spam reviews without prior notice.',
        isMandatory: true,
      },
      {
        clauseId: 'cust_11_privacy',
        order: 11,
        icon: '🔒',
        title: '11. Data & Privacy',
        titleHi: '11. Data & Privacy',
        content: 'To operate the service, deliver orders, process payments, and keep everyone safe, we collect your name, mobile number, email, delivery address, and order details. During an active order, your name, delivery address, and contact number (or masked call) may be shared with the supplier and rider. Please read our Privacy Policy for complete details.',
        contentHi: 'To operate the service, deliver orders, process payments, and keep everyone safe, we collect your name, mobile number, email, delivery address, and order details. During an active order, your name, delivery address, and contact number (or masked call) may be shared with the supplier and rider. Please read our Privacy Policy for complete details.',
        isMandatory: true,
      },
      {
        clauseId: 'cust_12_suspension',
        order: 12,
        icon: '⚠️',
        title: '12. Suspension & Termination',
        titleHi: '12. Suspension & Termination',
        content: 'If you violate these terms, commit fraud, repeatedly place fake orders, or mistreat riders/our team, we may suspend or permanently terminate your account without prior notice. You may request account deletion at any time, provided any outstanding payments or pending disputes are cleared first.',
        contentHi: 'If you violate these terms, commit fraud, repeatedly place fake orders, or mistreat riders/our team, we may suspend or permanently terminate your account without prior notice. You may request account deletion at any time, provided any outstanding payments or pending disputes are cleared first.',
        isMandatory: true,
      },
      {
        clauseId: 'cust_13_liability',
        order: 13,
        icon: '🛡️',
        title: '13. Limitation of Liability',
        titleHi: '13. Limitation of Liability',
        content: 'The platform is provided on an "as is" basis. To the extent permitted by law, RideHub Multivendor is not liable for any indirect loss, technical issue, network problem, traffic, weather, or order delays/app downtime caused by events beyond our control.',
        contentHi: 'The platform is provided on an "as is" basis. To the extent permitted by law, RideHub Multivendor is not liable for any indirect loss, technical issue, network problem, traffic, weather, or order delays/app downtime caused by events beyond our control.',
        isMandatory: true,
      },
      {
        clauseId: 'cust_14_changes',
        order: 14,
        icon: '🔄',
        title: '14. Changes to These Terms',
        titleHi: '14. Changes to These Terms',
        content: 'We may update these Customer Terms from time to time. Changes will be communicated via the app or email. Continuing to use the app after changes means you accept the updated terms.',
        contentHi: 'We may update these Customer Terms from time to time. Changes will be communicated via the app or email. Continuing to use the app after changes means you accept the updated terms.',
        isMandatory: true,
      },
      {
        clauseId: 'cust_15_governing_law',
        order: 15,
        icon: '⚖️',
        title: '15. Governing Law',
        titleHi: '15. Governing Law',
        content: 'These Customer Terms are governed by the laws of India. Any disputes shall be subject to the jurisdiction of the courts in Bhopal, Madhya Pradesh.',
        contentHi: 'These Customer Terms are governed by the laws of India. Any disputes shall be subject to the jurisdiction of the courts in Bhopal, Madhya Pradesh.',
        isMandatory: true,
      },
      {
        clauseId: 'cust_16_contact',
        order: 16,
        icon: '📧',
        title: '16. Contact Us',
        titleHi: '16. Contact Us',
        content: 'For questions, complaints, or order-related support, write to us at: ridehub24.in@gmail.com.\nBy tapping "Accept" or placing an order, you acknowledge that you have read and agree to these Customer Terms & Conditions.',
        contentHi: 'For questions, complaints, or order-related support, write to us at: ridehub24.in@gmail.com.\nBy tapping "Accept" or placing an order, you acknowledge that you have read and agree to these Customer Terms & Conditions.',
        isMandatory: true,
      },
    ],
  },
  rider: {
    title: 'Delivery Partner Terms & Conditions',
    titleHi: 'Delivery Partner Terms & Conditions',
    subtitle: 'Last updated: 8 December 2026 • These Terms apply to everyone who registers as a Delivery Partner on the RideHub Multivendor app (Bhopal, Madhya Pradesh, India). Tapping "Accept" means you agree to these Terms and our Privacy Policy.',
    subtitleHi: 'Last updated: 8 December 2026 • These Delivery Partner Terms & Conditions ("Partner Terms") apply to everyone who registers as a Delivery Partner ("Rider", "you") on the RideHub Multivendor app ("app", "platform"), operated by RideHub Multivendor, Bhopal, Madhya Pradesh, India ("we", "our"). Registering and tapping "Accept" means you agree to these Partner Terms, our general Terms & Conditions, and Privacy Policy.',
    clauses: [
      {
        clauseId: 'rider_1_eligibility',
        order: 1,
        icon: '🪪',
        title: '1. Who Can Become a Delivery Partner',
        titleHi: '1. Who Can Become a Delivery Partner',
        content: 'To become a Partner:\n• You must be at least 18 years old.\n• You must hold a valid driving licence for the vehicle you operate.\n• The vehicle must be owned by you or legally authorized for your use, with valid registration, insurance, and pollution certificate.\n• You must provide accurate personal and vehicle details and keep them updated.\n• You must have a smartphone with internet access and location enabled.\nWe may verify your documents. If any information appears inaccurate, incomplete, or unsafe, we may reject or cancel your registration.',
        contentHi: 'To become a Partner:\n• You must be at least 18 years old.\n• You must hold a valid driving licence for the vehicle you operate.\n• The vehicle must be owned by you or legally authorized for your use, with valid registration, insurance, and pollution certificate.\n• You must provide accurate personal and vehicle details and keep them updated.\n• You must have a smartphone with internet access and location enabled.\nWe may verify your documents. If any information appears inaccurate, incomplete, or unsafe, we may reject or cancel your registration.',
        isMandatory: true,
      },
      {
        clauseId: 'rider_2_relationship',
        order: 2,
        icon: '🤝',
        title: '2. Your Relationship with Us',
        titleHi: '2. Your Relationship with Us',
        content: 'You are an independent Delivery Partner, not our employee, agent, or worker. You decide when to go online and which orders to accept. This document does not create an employer-employee relationship. You are solely responsible for your vehicle, fuel, maintenance, mobile data, and applicable taxes.',
        contentHi: 'You are an independent Delivery Partner, not our employee, agent, or worker. You decide when to go online and which orders to accept. This document does not create an employer-employee relationship. You are solely responsible for your vehicle, fuel, maintenance, mobile data, and applicable taxes.',
        isMandatory: true,
      },
      {
        clauseId: 'rider_3_app_usage',
        order: 3,
        icon: '📱',
        title: '3. Using the App',
        titleHi: '3. Using the App',
        content: '• Use only your own account. Do not share your login, password, or account with anyone else.\n• Accept only the orders you can complete on time.\n• Follow pickup and delivery instructions as displayed in the app.\n• Keep location enabled while online or during an order so customers and suppliers can track the delivery.\n• Do not use fake GPS or manipulate orders or earnings in any way.',
        contentHi: '• Use only your own account. Do not share your login, password, or account with anyone else.\n• Accept only the orders you can complete on time.\n• Follow pickup and delivery instructions as displayed in the app.\n• Keep location enabled while online or during an order so customers and suppliers can track the delivery.\n• Do not use fake GPS or manipulate orders or earnings in any way.',
        isMandatory: true,
      },
      {
        clauseId: 'rider_4_delivery_conduct',
        order: 4,
        icon: '📦',
        title: '4. Delivery & Conduct',
        titleHi: '4. Delivery & Conduct',
        content: 'While completing orders, you agree to:\n• Collect items from the supplier in good condition and deliver them safely and on time.\n• Never open, tamper with, consume, or damage an order.\n• Treat customers, suppliers, and our team with courtesy.\n• Verify the delivery OTP or confirmation before handing over an order.\n• Maintain hygiene for food orders: use a clean delivery bag and keep your hands clean.\n• Never demand extra money, tips, or other favors from customers.',
        contentHi: 'While completing orders, you agree to:\n• Collect items from the supplier in good condition and deliver them safely and on time.\n• Never open, tamper with, consume, or damage an order.\n• Treat customers, suppliers, and our team with courtesy.\n• Verify the delivery OTP or confirmation before handing over an order.\n• Maintain hygiene for food orders: use a clean delivery bag and keep your hands clean.\n• Never demand extra money, tips, or other favors from customers.',
        isMandatory: true,
      },
      {
        clauseId: 'rider_5_road_safety',
        order: 5,
        icon: '🪖',
        title: '5. Road Safety & Legal Compliance',
        titleHi: '5. Road Safety & Legal Compliance',
        content: 'You must always follow traffic rules and the Motor Vehicles Act. Do not drive under the influence of alcohol or intoxicants, do not use your phone while riding, and do not engage in any behavior that endangers your life or others. Always wear a helmet when riding a two-wheeler. You are solely responsible for any challans, fines, or penalties incurred on the road.',
        contentHi: 'You must always follow traffic rules and the Motor Vehicles Act. Do not drive under the influence of alcohol or intoxicants, do not use your phone while riding, and do not engage in any behavior that endangers your life or others. Always wear a helmet when riding a two-wheeler. You are solely responsible for any challans, fines, or penalties incurred on the road.',
        isMandatory: true,
      },
      {
        clauseId: 'rider_6_earnings_payment',
        order: 6,
        icon: '💰',
        title: '6. Earnings & Payouts',
        titleHi: '6. Earnings & Payouts',
        content: 'Your earnings, incentives, and any deductions for each order are displayed in the app. Payouts are sent to your registered bank account or UPI within the timeline specified in the app. We may withhold or adjust payouts in cases of fraud, order damage caused by you, incorrect delivery, or violation of these terms. Applicable taxes on your earnings are your responsibility.',
        contentHi: 'Your earnings, incentives, and any deductions for each order are displayed in the app. Payouts are sent to your registered bank account or UPI within the timeline specified in the app. We may withhold or adjust payouts in cases of fraud, order damage caused by you, incorrect delivery, or violation of these terms. Applicable taxes on your earnings are your responsibility.',
        isMandatory: true,
      },
      {
        clauseId: 'rider_7_cod',
        order: 7,
        icon: '💵',
        title: '7. Cash on Delivery (if available)',
        titleHi: '7. Cash on Delivery (if available)',
        content: 'If you collect Cash on Delivery, you must collect the exact amount, keep it safe, and deposit it with us within the timeline specified in the app. Failure to deposit cash on time may result in account suspension and recovery of that amount from you.',
        contentHi: 'If you collect Cash on Delivery, you must collect the exact amount, keep it safe, and deposit it with us within the timeline specified in the app. Failure to deposit cash on time may result in account suspension and recovery of that amount from you.',
        isMandatory: true,
      },
      {
        clauseId: 'rider_8_cancellation',
        order: 8,
        icon: '⏱️',
        title: '8. Cancellations & Delays',
        titleHi: '8. Cancellations & Delays',
        content: 'Once an order is accepted, it should be completed. Frequent cancellations, late deliveries, or no-shows may lower your rating, reduce your earnings, or lead to account suspension. Genuine emergencies or events beyond your control will be reviewed fairly.',
        contentHi: 'Once an order is accepted, it should be completed. Frequent cancellations, late deliveries, or no-shows may lower your rating, reduce your earnings, or lead to account suspension. Genuine emergencies or events beyond your control will be reviewed fairly.',
        isMandatory: true,
      },
      {
        clauseId: 'rider_9_insurance',
        order: 9,
        icon: '🏥',
        title: '9. Insurance & Accidents',
        titleHi: '9. Insurance & Accidents',
        content: 'Maintaining valid vehicle insurance as required by law is your responsibility. RideHub Multivendor is not liable for any accident, injury, vehicle damage, or loss of goods occurring while using the app, unless required by law or covered by an announced insurance scheme of ours. Report any incident as soon as possible at ridehub24.in@gmail.com.',
        contentHi: 'Maintaining valid vehicle insurance as required by law is your responsibility. RideHub Multivendor is not liable for any accident, injury, vehicle damage, or loss of goods occurring while using the app, unless required by law or covered by an announced insurance scheme of ours. Report any incident as soon as possible at ridehub24.in@gmail.com.',
        isMandatory: true,
      },
      {
        clauseId: 'rider_10_prohibited',
        order: 10,
        icon: '🚫',
        title: '10. Prohibited Activities',
        titleHi: '10. Prohibited Activities',
        content: 'You must not:\n• Transport illegal, hazardous, or prohibited items.\n• Misuse customer or supplier information, or contact them for any purpose unrelated to the order.\n• Submit fake documents, mark fake deliveries, or file false complaints.\n• Harass, threaten, or discriminate against anyone.\n• Take orders off the app to avoid platform fees.\n• Harm the platform reputation or technology in any manner.',
        contentHi: 'You must not:\n• Transport illegal, hazardous, or prohibited items.\n• Misuse customer or supplier information, or contact them for any purpose unrelated to the order.\n• Submit fake documents, mark fake deliveries, or file false complaints.\n• Harass, threaten, or discriminate against anyone.\n• Take orders off the app to avoid platform fees.\n• Harm the platform reputation or technology in any manner.',
        isMandatory: true,
      },
      {
        clauseId: 'rider_11_privacy',
        order: 11,
        icon: '🔒',
        title: '11. Data & Privacy',
        titleHi: '11. Data & Privacy',
        content: 'To operate the service, pay you, and keep everyone safe, we collect your personal details, documents, vehicle information, bank/UPI details, and live location. During an active order, your name, photo, vehicle number, and live location may be visible to the customer and supplier. Please read our Privacy Policy for complete details.',
        contentHi: 'To operate the service, pay you, and keep everyone safe, we collect your personal details, documents, vehicle information, bank/UPI details, and live location. During an active order, your name, photo, vehicle number, and live location may be visible to the customer and supplier. Please read our Privacy Policy for complete details.',
        isMandatory: true,
      },
      {
        clauseId: 'rider_12_rating',
        order: 12,
        icon: '⭐',
        title: '12. Ratings & Feedback',
        titleHi: '12. Ratings & Feedback',
        content: 'Customers and suppliers may rate you. We may use ratings, complaints, and order data to evaluate your service quality. Repeated low ratings or serious complaints may lead to warnings, fewer orders, or removal from the platform.',
        contentHi: 'Customers and suppliers may rate you. We may use ratings, complaints, and order data to evaluate your service quality. Repeated low ratings or serious complaints may lead to warnings, fewer orders, or removal from the platform.',
        isMandatory: true,
      },
      {
        clauseId: 'rider_13_suspension',
        order: 13,
        icon: '⚠️',
        title: '13. Suspension & Termination',
        titleHi: '13. Suspension & Termination',
        content: 'If you violate these terms, commit fraud, endanger anyone’s safety, or provide false information, we may suspend or permanently terminate your account without prior notice. You may stop being a Delivery Partner at any time by logging out and requesting account deletion, provided all pending payouts, cash deposits, or penalties are settled first.',
        contentHi: 'If you violate these terms, commit fraud, endanger anyone’s safety, or provide false information, we may suspend or permanently terminate your account without prior notice. You may stop being a Delivery Partner at any time by logging out and requesting account deletion, provided all pending payouts, cash deposits, or penalties are settled first.',
        isMandatory: true,
      },
      {
        clauseId: 'rider_14_liability',
        order: 14,
        icon: '🛡️',
        title: '14. Limitation of Liability',
        titleHi: '14. Limitation of Liability',
        content: 'The platform is provided on an "as is" basis. To the extent permitted by law, RideHub Multivendor is not liable for any indirect loss, loss of earnings, or app downtime caused by technical issues, network problems, or events beyond our control.',
        contentHi: 'The platform is provided on an "as is" basis. To the extent permitted by law, RideHub Multivendor is not liable for any indirect loss, loss of earnings, or app downtime caused by technical issues, network problems, or events beyond our control.',
        isMandatory: true,
      },
      {
        clauseId: 'rider_15_changes',
        order: 15,
        icon: '🔄',
        title: '15. Changes to These Terms',
        titleHi: '15. Changes to These Terms',
        content: 'We may update these Partner Terms from time to time. Changes will be communicated via the app or email. Continuing to use the app after changes means you accept the updated terms.',
        contentHi: 'We may update these Partner Terms from time to time. Changes will be communicated via the app or email. Continuing to use the app after changes means you accept the updated terms.',
        isMandatory: true,
      },
      {
        clauseId: 'rider_16_governing_law',
        order: 16,
        icon: '⚖️',
        title: '16. Governing Law',
        titleHi: '16. Governing Law',
        content: 'These Delivery Partner Terms are governed by the laws of India. Any disputes shall be subject to the jurisdiction of the courts in Bhopal, Madhya Pradesh.',
        contentHi: 'These Delivery Partner Terms are governed by the laws of India. Any disputes shall be subject to the jurisdiction of the courts in Bhopal, Madhya Pradesh.',
        isMandatory: true,
      },
      {
        clauseId: 'rider_17_contact',
        order: 17,
        icon: '📧',
        title: '17. Contact Us',
        titleHi: '17. Contact Us',
        content: 'For questions, complaints, or to report an incident, write to us at: ridehub24.in@gmail.com.\nBy tapping "Accept", you acknowledge that you have read and agree to these Delivery Partner Terms & Conditions.',
        contentHi: 'For questions, complaints, or to report an incident, write to us at: ridehub24.in@gmail.com.\nBy tapping "Accept", you acknowledge that you have read and agree to these Delivery Partner Terms & Conditions.',
        isMandatory: true,
      },
    ],
  },
  supplier: {
    title: 'Supplier Terms & Conditions',
    titleHi: 'Supplier Terms & Conditions',
    subtitle: 'Last updated: 8 December 2026',
    subtitleHi: 'Last updated: 8 December 2026',
    clauses: [
      {
        clauseId: 'supp_1_eligibility',
        order: 1,
        icon: '🏪',
        title: '1. Who Can Become a Supplier',
        titleHi: '1. Who Can Become a Supplier',
        content: 'To become a Supplier, you must meet the following requirements:\n• Your business must be legally valid and you must be at least 18 years old.\n• You must hold valid business and identity documents (such as PAN, bank/UPI details, shop licence, GST if applicable, and FSSAI registration/licence for food businesses).\n• Provide accurate store name, address, location, contact number, and opening/closing hours, and keep them updated.\n• Use only your own account; do not share your login or password with unauthorized persons.\nWe may verify your documents. If any information appears inaccurate, incomplete, or unsafe, we may reject registration or cancel your account.',
        contentHi: 'To become a Supplier, you must meet the following requirements:\n• Your business must be legally valid and you must be at least 18 years old.\n• You must hold valid business and identity documents (such as PAN, bank/UPI details, shop licence, GST if applicable, and FSSAI registration/licence for food businesses).\n• Provide accurate store name, address, location, contact number, and opening/closing hours, and keep them updated.\n• Use only your own account; do not share your login or password with unauthorized persons.\nWe may verify your documents. If any information appears inaccurate, incomplete, or unsafe, we may reject registration or cancel your account.',
        isMandatory: true,
      },
      {
        clauseId: 'supp_2_relationship',
        order: 2,
        icon: '🤝',
        title: '2. Your Relationship with Us',
        titleHi: '2. Your Relationship with Us',
        content: 'You are an independent business partner/merchant, not our employee, agent, or joint venture. You decide when your store is online, which products to sell, and at what prices. You are solely responsible for your staff, inventory, packaging, utilities/rent, and all applicable taxes (such as GST and income tax).',
        contentHi: 'You are an independent business partner/merchant, not our employee, agent, or joint venture. You decide when your store is online, which products to sell, and at what prices. You are solely responsible for your staff, inventory, packaging, utilities/rent, and all applicable taxes (such as GST and income tax).',
        isMandatory: true,
      },
      {
        clauseId: 'supp_3_listing',
        order: 3,
        icon: '📋',
        title: '3. Store & Product Listings',
        titleHi: '3. Store & Product Listings',
        content: '• Upload accurate photos, names, descriptions, weight/quantity, expiry details, and prices for your products in the app.\n• Do not upload fake, misleading, or inaccurate photos of any product.\n• If an item is out of stock, immediately mark it as "Out of Stock" or unavailable in the app.\n• Always keep your menu and catalog updated according to platform guidelines.',
        contentHi: '• Upload accurate photos, names, descriptions, weight/quantity, expiry details, and prices for your products in the app.\n• Do not upload fake, misleading, or inaccurate photos of any product.\n• If an item is out of stock, immediately mark it as "Out of Stock" or unavailable in the app.\n• Always keep your menu and catalog updated according to platform guidelines.',
        isMandatory: true,
      },
      {
        clauseId: 'supp_4_packing',
        order: 4,
        icon: '📦',
        title: '4. Order Acceptance & Packaging',
        titleHi: '4. Order Acceptance & Packaging',
        content: 'Upon receiving an order, you agree to:\n• Promptly accept or reject incoming orders in the app so the customer’s time is not wasted.\n• After accepting an order, prepare it with the correct quantity, proper quality, and on time.\n• Pack items cleanly, securely, and in tamper-proof packaging so nothing breaks or spills during delivery.\n• Maintain strict cleanliness and hygiene for all food and beverage orders.',
        contentHi: 'Upon receiving an order, you agree to:\n• Promptly accept or reject incoming orders in the app so the customer’s time is not wasted.\n• After accepting an order, prepare it with the correct quantity, proper quality, and on time.\n• Pack items cleanly, securely, and in tamper-proof packaging so nothing breaks or spills during delivery.\n• Maintain strict cleanliness and hygiene for all food and beverage orders.',
        isMandatory: true,
      },
      {
        clauseId: 'supp_5_handover',
        order: 5,
        icon: '🛵',
        title: '5. Rider Handover & Conduct',
        titleHi: '5. Rider Handover & Conduct',
        content: 'When the delivery rider arrives at your store, hand over the correct order without unnecessary delay and verify handover/OTP in the app. Treat riders, customers, and our support team with courtesy and respect.',
        contentHi: 'When the delivery rider arrives at your store, hand over the correct order without unnecessary delay and verify handover/OTP in the app. Treat riders, customers, and our support team with courtesy and respect.',
        isMandatory: true,
      },
      {
        clauseId: 'supp_6_quality',
        order: 6,
        icon: '✅',
        title: '6. Quality, Freshness & Legal Compliance',
        titleHi: '6. Quality, Freshness & Legal Compliance',
        content: 'You are solely responsible for the quality, freshness, authenticity, and safety of every product you sell. Compliance with FSSAI regulations is mandatory for food items. Selling expired, adulterated, counterfeit, or legally prohibited goods is strictly forbidden.',
        contentHi: 'You are solely responsible for the quality, freshness, authenticity, and safety of every product you sell. Compliance with FSSAI regulations is mandatory for food items. Selling expired, adulterated, counterfeit, or legally prohibited goods is strictly forbidden.',
        isMandatory: true,
      },
      {
        clauseId: 'supp_7_payment',
        order: 7,
        icon: '💰',
        title: '7. Earnings, Commission & Payouts',
        titleHi: '7. Earnings, Commission & Payouts',
        content: 'Your earnings per order, app commission/platform plan (as communicated during onboarding or in the app), and any applicable deductions or taxes are shown in the app dashboard. After successful order delivery, payouts are transferred to your registered bank account or UPI within the settlement timeline specified in the app. We may withhold or adjust payouts in cases of fraud, customer refunds caused by incorrect/spoiled items, or violation of these terms.',
        contentHi: 'Your earnings per order, app commission/platform plan (as communicated during onboarding or in the app), and any applicable deductions or taxes are shown in the app dashboard. After successful order delivery, payouts are transferred to your registered bank account or UPI within the settlement timeline specified in the app. We may withhold or adjust payouts in cases of fraud, customer refunds caused by incorrect/spoiled items, or violation of these terms.',
        isMandatory: true,
      },
      {
        clauseId: 'supp_8_refund',
        order: 8,
        icon: '🔄',
        title: '8. Returns, Refunds & Cancellations',
        titleHi: '8. Returns, Refunds & Cancellations',
        content: '• If a customer receives an incorrect, missing, expired, or spoiled item due to supplier error, the cost of replacement or refund will be adjusted from the supplier.\n• Frequent cancellations after accepting orders or excessive delays may reduce your store rating or lead to penalties/account suspension.',
        contentHi: '• If a customer receives an incorrect, missing, expired, or spoiled item due to supplier error, the cost of replacement or refund will be adjusted from the supplier.\n• Frequent cancellations after accepting orders or excessive delays may reduce your store rating or lead to penalties/account suspension.',
        isMandatory: true,
      },
      {
        clauseId: 'supp_9_prohibited',
        order: 9,
        icon: '🚫',
        title: '9. Prohibited Activities',
        titleHi: '9. Prohibited Activities',
        content: 'While operating on the app, you must not:\n• Sell illegal, hazardous, expired, or unauthorized products.\n• Take direct orders from customers outside the app or share your personal number to bypass platform fees or systems.\n• Create fake orders, post fake reviews, or artificially inflate your ratings.\n• Misuse the personal information of customers or riders, or contact them for any purpose unrelated to the order.\n• Harm the platform reputation, app code, or technology in any manner.',
        contentHi: 'While operating on the app, you must not:\n• Sell illegal, hazardous, expired, or unauthorized products.\n• Take direct orders from customers outside the app or share your personal number to bypass platform fees or systems.\n• Create fake orders, post fake reviews, or artificially inflate your ratings.\n• Misuse the personal information of customers or riders, or contact them for any purpose unrelated to the order.\n• Harm the platform reputation, app code, or technology in any manner.',
        isMandatory: true,
      },
      {
        clauseId: 'supp_10_privacy',
        order: 10,
        icon: '🔒',
        title: '10. Data & Privacy',
        titleHi: '10. Data & Privacy',
        content: 'To operate the service, display orders, and pay you, we collect your business details, documents, store location, product catalog, and bank/UPI details. Your store name, photo, address, products, and ratings may be visible to customers and riders on the app. Please read our Privacy Policy for complete details.',
        contentHi: 'To operate the service, display orders, and pay you, we collect your business details, documents, store location, product catalog, and bank/UPI details. Your store name, photo, address, products, and ratings may be visible to customers and riders on the app. Please read our Privacy Policy for complete details.',
        isMandatory: true,
      },
      {
        clauseId: 'supp_11_rating',
        order: 11,
        icon: '⭐',
        title: '11. Ratings & Store Visibility',
        titleHi: '11. Ratings & Store Visibility',
        content: 'Customers may rate and review you and your products. We use ratings, cancellation rates, packing times, and complaint data to evaluate store quality. Repeated low ratings or serious complaints may lead to warnings, reduced store visibility, or removal from the platform.',
        contentHi: 'Customers may rate and review you and your products. We use ratings, cancellation rates, packing times, and complaint data to evaluate store quality. Repeated low ratings or serious complaints may lead to warnings, reduced store visibility, or removal from the platform.',
        isMandatory: true,
      },
      {
        clauseId: 'supp_12_suspension',
        order: 12,
        icon: '⚠️',
        title: '12. Suspension & Termination',
        titleHi: '12. Suspension & Termination',
        content: 'If you violate these terms, sell counterfeit/expired goods, commit fraud, or provide false information, we may suspend or permanently close your store without prior notice. You may request store closure and account deletion at any time, provided all active orders, pending refunds, and settlements are cleared first.',
        contentHi: 'If you violate these terms, sell counterfeit/expired goods, commit fraud, or provide false information, we may suspend or permanently close your store without prior notice. You may request store closure and account deletion at any time, provided all active orders, pending refunds, and settlements are cleared first.',
        isMandatory: true,
      },
      {
        clauseId: 'supp_13_liability',
        order: 13,
        icon: '🛡️',
        title: '13. Limitation of Liability',
        titleHi: '13. Limitation of Liability',
        content: 'The platform is provided on an "as is" basis. To the extent permitted by law, RideHub Multivendor is not liable for any indirect loss, business or revenue loss, technical issues, network problems, or app downtime caused by events beyond our control.',
        contentHi: 'The platform is provided on an "as is" basis. To the extent permitted by law, RideHub Multivendor is not liable for any indirect loss, business or revenue loss, technical issues, network problems, or app downtime caused by events beyond our control.',
        isMandatory: true,
      },
      {
        clauseId: 'supp_14_changes',
        order: 14,
        icon: '🔄',
        title: '14. Changes to These Terms',
        titleHi: '14. Changes to These Terms',
        content: 'We may update these Supplier Terms from time to time. Changes will be communicated via the app or email. Continuing to use the app after changes means you accept the updated terms.',
        contentHi: 'We may update these Supplier Terms from time to time. Changes will be communicated via the app or email. Continuing to use the app after changes means you accept the updated terms.',
        isMandatory: true,
      },
      {
        clauseId: 'supp_15_governing_law',
        order: 15,
        icon: '⚖️',
        title: '15. Governing Law',
        titleHi: '15. Governing Law',
        content: 'These Supplier Terms are governed by the laws of India. Any disputes shall be subject to the jurisdiction of the courts in Bhopal, Madhya Pradesh.',
        contentHi: 'These Supplier Terms are governed by the laws of India. Any disputes shall be subject to the jurisdiction of the courts in Bhopal, Madhya Pradesh.',
        isMandatory: true,
      },
      {
        clauseId: 'supp_16_contact',
        order: 16,
        icon: '📧',
        title: '16. Contact Us',
        titleHi: '16. Contact Us',
        content: 'For questions, complaints, or any settlement/order support, write to us at: ridehub24.in@gmail.com.\nBy tapping "Accept", you acknowledge that you have read and agree to these Supplier Terms & Conditions.',
        contentHi: 'For questions, complaints, or any settlement/order support, write to us at: ridehub24.in@gmail.com.\nBy tapping "Accept", you acknowledge that you have read and agree to these Supplier Terms & Conditions.',
        isMandatory: true,
      },
    ],
  },
};

export const HindiTermsModal: React.FC<HindiTermsModalProps> = ({
  visible,
  role,
  userId,
  defaultName = '',
  onAccept,
  onClose,
}) => {
  const normalizedRole = (role === 'delivery_partner' || role === 'rider')
    ? 'rider'
    : (role === 'supplier' || role === 'seller_partner')
    ? 'supplier'
    : 'customer';
  const isSupplierTerms = normalizedRole === 'supplier';

  const { isDark, currentColors } = useTheme(normalizedRole);
  const useDarkTheme = isDark && !isSupplierTerms;
  const defaultTerms = ALL_TERMS[normalizedRole] || ALL_TERMS.customer;

  // Language state: default English with 1-tap Hindi toggle
  const [language, setLanguage] = useState<'en' | 'hi'>('en');
  const [termsData, setTermsData] = useState<TermsSet>(defaultTerms);

  // Default check all clauses for fast, seamless one-tap continuation
  const [selectedClauses, setSelectedClauses] = useState<Record<string, boolean>>(() => {
    const init: Record<string, boolean> = {};
    defaultTerms.clauses.forEach(c => { init[c.clauseId] = true; });
    return init;
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [hasReachedTermsBottom, setHasReachedTermsBottom] = useState(false);
  const termsViewportHeight = useRef(0);
  const termsContentHeight = useRef(0);
  const termsScrollRef = useRef<ScrollView>(null);
  const slideAnim = useRef(new Animated.Value(SCREEN_WIDTH)).current;

  useEffect(() => {
    if (visible) {
      slideAnim.setValue(SCREEN_WIDTH);
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 280,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }).start();
      setErrorMessage('');
      setHasReachedTermsBottom(false);
      termsViewportHeight.current = 0;
      termsContentHeight.current = 0;
      termsScrollRef.current?.scrollTo({ y: 0, animated: false });
      const nextTerms = ALL_TERMS[normalizedRole] || ALL_TERMS.customer;
      setTermsData(nextTerms);
      const initClauses: Record<string, boolean> = {};
      nextTerms.clauses.forEach(c => { initClauses[c.clauseId] = true; });
      setSelectedClauses(initClauses);
      fetchTerms();
    }
  }, [visible, role, defaultName, normalizedRole]);

  const fetchTerms = async () => {
    try {
      const response = await axios.get(`${API_BASE_URL}/api/terms/${normalizedRole}`, { timeout: 4000 });
      if (response.data?.terms?.clauses) {
        // Backend terms loaded
      }
    } catch (e) {
      // Use local high-fidelity terms
    }
  };

  const toggleClause = (id: string) => {
    setSelectedClauses(prev => ({ ...prev, [id]: !prev[id] }));
    setErrorMessage('');
  };

  const isAllSelected = termsData.clauses.length > 0 && termsData.clauses.every(c => selectedClauses[c.clauseId]);
  const acceptedCount = termsData.clauses.filter(c => selectedClauses[c.clauseId]).length;

  const handleTermsLayout = (event: any) => {
    termsViewportHeight.current = event.nativeEvent.layout.height;
    if (termsContentHeight.current <= termsViewportHeight.current + 24) {
      setHasReachedTermsBottom(true);
    }
  };

  const handleTermsContentSizeChange = (_width: number, height: number) => {
    termsContentHeight.current = height;
    if (height <= termsViewportHeight.current + 24) {
      setHasReachedTermsBottom(true);
    }
  };

  const handleTermsScroll = (event: any) => {
    const { contentOffset, contentSize, layoutMeasurement } = event.nativeEvent;
    if (contentOffset.y + layoutMeasurement.height >= contentSize.height - 24) {
      setHasReachedTermsBottom(true);
    }
  };

  const toggleSelectAll = () => {
    const nextState = !isAllSelected;
    const updated: Record<string, boolean> = {};
    termsData.clauses.forEach(c => {
      updated[c.clauseId] = nextState;
    });
    setSelectedClauses(updated);
    setErrorMessage('');
  };

  const handleAccept = async () => {
    setErrorMessage('');
    if (isSupplierTerms && !hasReachedTermsBottom) {
      setErrorMessage('Please scroll to the bottom of the terms before accepting.');
      return;
    }
    const mandatoryClauses = termsData.clauses.filter(c => c.isMandatory);
    const missing = mandatoryClauses.filter(c => !selectedClauses[c.clauseId]);

    if (missing.length > 0) {
      setErrorMessage('Please check "Accept All Terms" or tick all clauses to proceed.');
      return;
    }

    const resolvedName = defaultName.trim() || 'Verified User';

    setIsSubmitting(true);
    const acceptedList = Object.keys(selectedClauses).filter(k => selectedClauses[k]);

    try {
      await axios.post(`${API_BASE_URL}/api/terms/accept`, {
        userId,
        role: normalizedRole,
        signedName: resolvedName,
        clausesAccepted: acceptedList,
        version: '1.0',
        language,
      }, { timeout: 6000 });
    } catch (apiErr) {
      console.log('Terms accept API note:', apiErr);
    } finally {
      setIsSubmitting(false);
      onAccept({
        signedName: resolvedName,
        clausesAccepted: acceptedList,
        version: '1.0',
        language,
      });
    }
  };

  const isEn = language === 'en';
  const rolePdfTitle =
    normalizedRole === 'rider'
      ? 'Delivery Partner Terms & Conditions'
      : normalizedRole === 'supplier'
      ? 'Supplier Terms & Conditions'
      : 'Customer Terms & Conditions';

  const rolePdfIntro =
    normalizedRole === 'rider'
      ? 'These Delivery Partner Terms & Conditions ("Partner Terms") apply to everyone who registers as a Delivery Partner ("Rider", "you") on the RideHub Multivendor app ("app", "platform"). This app is operated by RideHub Multivendor, Bhopal, Madhya Pradesh, India ("we", "our"). By registering as a Delivery Partner and tapping "Accept", you agree to these Partner Terms, our general Terms & Conditions, and Privacy Policy.'
      : normalizedRole === 'supplier'
      ? 'These Supplier Terms & Conditions ("Supplier Terms") apply to all businesses, stores, cloud kitchens, manufacturers, and sellers who register as a supplier/vendor ("Supplier", "you") on the RideHub Multivendor app ("app", "platform"). This app is operated by RideHub Multivendor, Bhopal, Madhya Pradesh, India ("we", "our"). By registering as a Supplier and tapping "Accept", you agree to these Supplier Terms, our general Terms & Conditions, and Privacy Policy.'
      : 'These Customer Terms & Conditions ("Customer Terms") apply to everyone who registers as a customer ("Customer", "you") or places an order on the RideHub Multivendor app ("app", "platform"). This app is operated by RideHub Multivendor, Bhopal, Madhya Pradesh, India ("we", "our"). By registering as a Customer, placing an order, or tapping "Accept", you agree to these Customer Terms, our general Terms & Conditions, and Privacy Policy.';

  const handleCloseWithSlide = () => {
    if (!onClose) return;
    Animated.timing(slideAnim, {
      toValue: SCREEN_WIDTH,
      duration: 220,
      easing: Easing.in(Easing.cubic),
      useNativeDriver: true,
    }).start(() => onClose());
  };

  const handlePdfAccept = () => {
    const resolvedName = defaultName.trim() || 'Verified User';
    onAccept({
      signedName: resolvedName,
      clausesAccepted: termsData.clauses.map((c) => c.clauseId),
      version: '1.0',
      language,
    });
    axios
      .post(
        `${API_BASE_URL}/api/terms/accept`,
        {
          userId,
          role: normalizedRole,
          signedName: resolvedName,
          clausesAccepted: termsData.clauses.map((c) => c.clauseId),
          version: '1.0',
          language,
        },
        { timeout: 6000 },
      )
      .catch(() => {});
  };

  return (
    <Modal visible={visible} animationType="none" transparent={true} onRequestClose={handleCloseWithSlide}>
      <View style={styles.overlay}>
        <Animated.View
          style={[
            styles.modalCard,
            { backgroundColor: '#FFFFFF', transform: [{ translateX: slideAnim }] },
          ]}
        >
          <SafeAreaView style={{ flex: 1, backgroundColor: '#FFFFFF' }}>
            {/* Minimal Top Bar */}
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#E2E8F0', backgroundColor: '#FFFFFF' }}>
              <TouchableOpacity
                onPress={handleCloseWithSlide}
                style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: '#F1F5F9', alignItems: 'center', justifyContent: 'center' }}
              >
                <Text style={{ fontSize: 18, fontWeight: '700', color: '#0F172A' }}>←</Text>
              </TouchableOpacity>
              <Text style={{ flex: 1, marginHorizontal: 12, fontSize: 14, fontWeight: '800', color: '#0F172A' }} numberOfLines={1}>
                {rolePdfTitle}
              </Text>
              <TouchableOpacity
                onPress={handleCloseWithSlide}
                style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: '#F1F5F9', alignItems: 'center', justifyContent: 'center' }}
              >
                <Text style={{ fontSize: 14, fontWeight: '800', color: '#475569' }}>✕</Text>
              </TouchableOpacity>
            </View>

            {/* Clean PDF-Style Document Body */}
            <ScrollView
              ref={termsScrollRef}
              style={{ flex: 1, backgroundColor: '#FFFFFF' }}
              contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 20, paddingBottom: 32 }}
              showsVerticalScrollIndicator={true}
            >
              <Text style={{ fontSize: 22, fontWeight: '800', color: '#111827', marginBottom: 6 }}>
                {rolePdfTitle}
              </Text>
              <Text style={{ fontSize: 13, fontStyle: 'italic', color: '#4B5563', marginBottom: 14 }}>
                Last updated: 8 December 2026
              </Text>
              <Text style={{ fontSize: 13.5, lineHeight: 21, color: '#1F2937', marginBottom: 18 }}>
                {rolePdfIntro}
              </Text>

              {termsData.clauses.map((clause) => (
                <View key={clause.clauseId} style={{ marginBottom: 16 }}>
                  <Text style={{ fontSize: 16, fontWeight: '800', color: '#111827', marginBottom: 6 }}>
                    {clause.title}
                  </Text>
                  <Text style={{ fontSize: 13.5, lineHeight: 21, color: '#1F2937' }}>
                    {clause.content}
                  </Text>
                </View>
              ))}
            </ScrollView>

            {/* Sticky Accept Footer */}
            <View style={{ paddingHorizontal: 16, paddingVertical: 12, borderTopWidth: 1, borderTopColor: '#E2E8F0', backgroundColor: '#FFFFFF' }}>
              <TouchableOpacity
                style={{ backgroundColor: '#0066FF', borderRadius: 12, paddingVertical: 13, alignItems: 'center', justifyContent: 'center' }}
                onPress={handlePdfAccept}
                disabled={isSubmitting}
                activeOpacity={0.88}
              >
                {isSubmitting ? (
                  <ActivityIndicator color="#FFFFFF" size="small" />
                ) : (
                  <Text style={{ color: '#FFFFFF', fontSize: 15, fontWeight: '800' }}>
                    Accept & Continue →
                  </Text>
                )}
              </TouchableOpacity>
            </View>
          </SafeAreaView>
        </Animated.View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.35)',
  },
  modalCard: {
    flex: 1,
    width: '100%',
    height: '100%',
    backgroundColor: '#FFFFFF',
    borderRadius: 0,
    overflow: 'hidden',
    display: 'flex',
    flexDirection: 'column',
  },
  header: {
    position: 'relative',
    backgroundColor: '#0052FF',
    paddingHorizontal: 18,
    paddingTop: 18,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#003BB5',
  },
  headerTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  badgePill: {
    backgroundColor: 'rgba(255, 255, 255, 0.22)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.4)',
  },
  badgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  langSwitchWrap: {
    flexDirection: 'row',
    backgroundColor: 'rgba(0, 0, 0, 0.2)',
    borderRadius: 16,
    padding: 2,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.25)',
    marginLeft: 'auto',
    marginRight: 8,
  },
  langBtn: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 14,
  },
  langBtnActive: {
    backgroundColor: '#FFFFFF',
  },
  langBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: 'rgba(255, 255, 255, 0.9)',
  },
  langBtnTextActive: {
    color: '#0066FF',
    fontWeight: '900',
  },
  closeHeaderBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  closeHeaderBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },
  headerTitle: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '900',
    lineHeight: 22,
    letterSpacing: 0.2,
  },
  headerSubtitle: {
    color: '#E0EDFF',
    fontSize: 12,
    marginTop: 3,
    lineHeight: 16,
  },
  selectAllBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F0F6FF',
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#DBEAFE',
  },
  selectAllBarActive: {
    backgroundColor: '#EFF6FF',
    borderBottomColor: '#BFDBFE',
  },
  selectAllTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0066FF',
  },
  selectAllTitleActive: {
    color: '#0052CC',
  },
  selectAllSub: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 1,
  },
  countBadge: {
    backgroundColor: '#DBEAFE',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
  },
  countBadgeActive: {
    backgroundColor: '#0066FF',
  },
  countBadgeText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#0066FF',
  },
  countBadgeTextActive: {
    color: '#FFFFFF',
  },
  errorBox: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FCA5A5',
    borderWidth: 1,
    padding: 10,
    marginHorizontal: 16,
    marginTop: 10,
    borderRadius: 10,
  },
  errorText: {
    color: '#DC2626',
    fontSize: 12,
    fontWeight: '700',
  },
  clausesScrollContainer: {
    flex: 1,
    minHeight: 0,
    position: 'relative',
  },
  clausesScroll: {
    flex: 1,
    paddingHorizontal: 16,
  },
  termsBottomFade: {
    position: 'absolute',
    left: 16,
    right: 16,
    bottom: 0,
    height: 28,
  },
  clausesScrollContent: {
    paddingVertical: 12,
  },
  clauseCard: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    borderRadius: 16,
    padding: 14,
    marginBottom: 10,
    shadowColor: '#0066FF',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  clauseCardChecked: {
    backgroundColor: '#F8FBFF',
    borderColor: '#93C5FD',
  },
  clauseTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
  },
  clauseIcon: {
    fontSize: 16,
    marginLeft: 8,
    marginRight: 6,
  },
  clauseTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#1E293B',
    flex: 1,
  },
  clauseTitleChecked: {
    color: '#0066FF',
  },
  clauseContent: {
    fontSize: 12,
    color: '#475569',
    lineHeight: 18,
    paddingLeft: 30,
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: '#94A3B8',
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  checkboxActive: {
    backgroundColor: '#0066FF',
    borderColor: '#0066FF',
  },
  checkmark: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '900',
    lineHeight: 15,
  },
  footer: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
  },
  cancelBtn: {
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    marginRight: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  cancelBtnText: {
    color: '#64748B',
    fontSize: 13,
    fontWeight: '700',
  },
  submitBtn: {
    flex: 1,
    backgroundColor: '#0066FF',
    paddingVertical: 14,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#0066FF',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 8,
    elevation: 5,
  },
  submitBtnDisabled: {
    backgroundColor: '#94A3B8',
  },
  submitBtnContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  submitBtnIcon: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '900',
    marginRight: 6,
  },
  submitBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '900',
    letterSpacing: 0.3,
  },
});

export default HindiTermsModal;
