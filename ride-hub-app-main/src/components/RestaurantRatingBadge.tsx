import React from 'react';
import { StyleSheet, Text, TouchableOpacity } from 'react-native';

interface RestaurantRatingBadgeProps {
  rating: number | null | undefined;
  onPress: () => void;
}

const RestaurantRatingBadge: React.FC<RestaurantRatingBadgeProps> = ({ rating, onPress }) => {
  const numericRating = Number(rating);
  const ratingLabel = Number.isFinite(numericRating) && numericRating > 0
    ? `★ ${numericRating.toFixed(1)}`
    : '★ —';

  return (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityLabel={`View reviews, ${ratingLabel}`}
      onPress={onPress}
      activeOpacity={0.8}
      style={styles.badge}
    >
      <Text style={styles.label} numberOfLines={1}>{ratingLabel}</Text>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  badge: {
    minWidth: 66,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: '#FFF7E6',
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  label: {
    color: '#92400E',
    fontSize: 12,
    fontWeight: '800',
  },
});

export default RestaurantRatingBadge;
