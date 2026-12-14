import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import api from '../services/api';

const RestaurantReviewsScreen = ({ route, navigation }: any) => {
  const {
    restaurantId,
    restaurantName = 'Store',
    averageRating: initialRating,
    totalReviews: initialCount,
  } = route.params || {};
  const [reviews, setReviews] = useState<any[]>([]);
  const [averageRating, setAverageRating] = useState(Number(initialRating) || 0);
  const [totalReviews, setTotalReviews] = useState(Number(initialCount) || 0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const loadReviews = useCallback(async () => {
    if (!restaurantId) {
      setError('Reviews are unavailable because the store ID is missing.');
      setLoading(false);
      setRefreshing(false);
      return;
    }

    try {
      setError('');
      let response = await api.get(`/bookings/reviews/${restaurantId}`).catch(() => null);
      if (!response?.data?.success) {
        response = await api.get(`/reviews/${restaurantId}`);
      }
      if (!response?.data?.success) {
        throw new Error(response?.data?.message || 'Unable to load reviews.');
      }
      const data = response.data;
      setReviews(Array.isArray(data.reviews) ? data.reviews : []);
      setAverageRating(Number(data.averageRating) || 0);
      setTotalReviews(Number(data.totalReviews) || 0);
    } catch (loadError: any) {
      console.error('[RestaurantReviewsScreen] Failed to load reviews:', loadError);
      setError(loadError?.response?.data?.message || loadError?.message || 'Unable to load reviews.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [restaurantId]);

  useEffect(() => {
    loadReviews();
  }, [loadReviews]);

  const refresh = () => {
    setRefreshing(true);
    loadReviews();
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom', 'left', 'right']}>
      <StatusBar backgroundColor="#0754C7" barStyle="light-content" />
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} accessibilityRole="button" style={styles.backButton}>
          <Text style={styles.backText}>‹</Text>
        </TouchableOpacity>
        <View style={styles.headerText}>
          <Text style={styles.title}>Reviews & Ratings</Text>
          <Text style={styles.storeName} numberOfLines={1}>{restaurantName}</Text>
        </View>
      </View>

      <ScrollView
        style={styles.content}
        contentContainerStyle={styles.contentContainer}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor="#0066FF" />}
      >
        <View style={styles.summaryCard}>
          <Text style={styles.average}>{averageRating > 0 ? averageRating.toFixed(1) : '—'}</Text>
          <View style={styles.summaryDetails}>
            <Text style={styles.stars}>★★★★★</Text>
            <Text style={styles.reviewCount}>{totalReviews} customer {totalReviews === 1 ? 'review' : 'reviews'}</Text>
          </View>
        </View>

        {loading ? (
          <View style={styles.stateView}>
            <ActivityIndicator size="large" color="#0066FF" />
            <Text style={styles.stateText}>Loading reviews…</Text>
          </View>
        ) : error ? (
          <View style={styles.stateView}>
            <Text style={styles.errorText}>{error}</Text>
            <TouchableOpacity style={styles.retryButton} onPress={refresh}>
              <Text style={styles.retryText}>Try again</Text>
            </TouchableOpacity>
          </View>
        ) : reviews.length === 0 ? (
          <View style={styles.stateView}>
            <Text style={styles.emptyIcon}>☆</Text>
            <Text style={styles.emptyTitle}>No reviews yet</Text>
            <Text style={styles.stateText}>Customer reviews will appear here after they rate an order.</Text>
          </View>
        ) : (
          reviews.map((review, index) => {
            const name = review.customerName || review.userName || 'Customer';
            const date = review.createdAt || review.ratedAt;
            const items = Array.isArray(review.orderedItems) ? review.orderedItems : [];
            const rating = Number(review.rating || review.restaurantRating) || 0;
            return (
              <View key={String(review._id || review.id || index)} style={styles.reviewCard}>
                <View style={styles.reviewHeader}>
                  <View style={styles.avatar}>
                    <Text style={styles.avatarText}>{name.slice(0, 1).toUpperCase()}</Text>
                  </View>
                  <View style={styles.reviewer}>
                    <Text style={styles.customerName} numberOfLines={1}>{name}</Text>
                    <Text style={styles.date}>
                      {date ? new Date(date).toLocaleString('en-IN', {
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      }) : 'Date unavailable'}
                    </Text>
                  </View>
                  <View style={styles.ratingBadge}>
                    <Text style={styles.ratingText}>★ {rating.toFixed(1)}</Text>
                  </View>
                </View>
                <Text style={styles.comment}>
                  {review.comment || review.feedback || review.restaurantFeedback || review.reviewText || 'No written feedback.'}
                </Text>
                <View style={styles.itemsSection}>
                  <Text style={styles.itemsTitle}>Items in this order</Text>
                  {items.length > 0 ? items.map((item: any, itemIndex: number) => (
                    <Text key={`${item.name}-${itemIndex}`} style={styles.itemText}>
                      {item.quantity} × {item.name}
                      {item.price !== null && item.price !== undefined ? ` · ₹${item.price}` : ''}
                    </Text>
                  )) : (
                    <Text style={styles.itemsUnavailable}>Order item details were not linked to this review.</Text>
                  )}
                </View>
              </View>
            );
          })
        )}
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#F8FAFC' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0754C7',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  backButton: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  backText: { color: '#FFFFFF', fontSize: 34, lineHeight: 38 },
  headerText: { flex: 1, marginLeft: 8 },
  title: { color: '#FFFFFF', fontSize: 18, fontWeight: '800' },
  storeName: { color: '#DBEAFE', fontSize: 12, marginTop: 2 },
  content: { flex: 1 },
  contentContainer: { padding: 16, paddingBottom: 32 },
  summaryCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 18,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  average: { color: '#0F172A', fontSize: 42, fontWeight: '900', marginRight: 18 },
  summaryDetails: { flex: 1 },
  stars: { color: '#F59E0B', fontSize: 18, letterSpacing: 2 },
  reviewCount: { color: '#64748B', fontSize: 13, fontWeight: '600', marginTop: 4 },
  reviewCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  reviewHeader: { flexDirection: 'row', alignItems: 'center' },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#DBEAFE',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  avatarText: { color: '#0754C7', fontSize: 16, fontWeight: '800' },
  reviewer: { flex: 1 },
  customerName: { color: '#0F172A', fontSize: 14, fontWeight: '800' },
  date: { color: '#64748B', fontSize: 11, marginTop: 3 },
  ratingBadge: { backgroundColor: '#15803D', borderRadius: 7, paddingHorizontal: 8, paddingVertical: 5 },
  ratingText: { color: '#FFFFFF', fontSize: 12, fontWeight: '800' },
  comment: { color: '#334155', fontSize: 14, lineHeight: 21, marginTop: 14 },
  itemsSection: { borderTopWidth: 1, borderTopColor: '#E2E8F0', marginTop: 14, paddingTop: 11 },
  itemsTitle: { color: '#475569', fontSize: 11, fontWeight: '800', textTransform: 'uppercase', marginBottom: 6 },
  itemText: { color: '#1E293B', fontSize: 13, lineHeight: 20 },
  itemsUnavailable: { color: '#94A3B8', fontSize: 12, fontStyle: 'italic' },
  stateView: { alignItems: 'center', justifyContent: 'center', padding: 32, minHeight: 180 },
  stateText: { color: '#64748B', fontSize: 13, textAlign: 'center', marginTop: 10 },
  errorText: { color: '#B91C1C', fontSize: 14, textAlign: 'center' },
  retryButton: { backgroundColor: '#0066FF', borderRadius: 10, paddingHorizontal: 16, paddingVertical: 10, marginTop: 14 },
  retryText: { color: '#FFFFFF', fontWeight: '800' },
  emptyIcon: { color: '#F59E0B', fontSize: 44 },
  emptyTitle: { color: '#0F172A', fontSize: 17, fontWeight: '800', marginTop: 8 },
});

export default RestaurantReviewsScreen;
