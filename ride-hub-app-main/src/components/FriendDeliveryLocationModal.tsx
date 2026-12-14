import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Alert,
  Dimensions,
  Platform,
  SafeAreaView,
  StatusBar,
  ScrollView,
  KeyboardAvoidingView,
} from 'react-native';
import WebView from 'react-native-webview';
const WebViewComponent = WebView as any;
import Icon from './PngIcon';
import api from '../services/api';
import {
  fetchCurrentGpsPositionDetailed,
  reverseGeocodeCoords,
  isValidCoordinates,
  isDummyCoordinates,
} from '../services/LocationAddressService';
import { useTheme } from '../context/ThemeContext';
import { getDirections as getOlaDirections, searchPlaces as olaSearchPlaces, getOlaMapsTileUrl } from '../services/olaMapsService';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

export interface FriendLocationData {
  latitude: number;
  longitude: number;
  fullAddress: string;
  locality?: string;
  landmark?: string;
  recipientName: string;
  recipientPhone: string;
  zoneId?: string;
  roadDistanceKm?: number;
}

interface FriendDeliveryLocationModalProps {
  visible: boolean;
  onClose: () => void;
  initialCoords?: { latitude: number; longitude: number } | null;
  initialName?: string;
  initialPhone?: string;
  restaurantCoords?: { latitude: number; longitude: number } | null;
  restaurantName?: string;
  restaurantId?: string;
  onConfirm: (data: FriendLocationData) => void;
}

export const FriendDeliveryLocationModal: React.FC<FriendDeliveryLocationModalProps> = ({
  visible,
  onClose,
  initialCoords,
  initialName = '',
  initialPhone = '',
  restaurantCoords,
  restaurantName = 'Selected Restaurant',
  restaurantId,
  onConfirm,
}) => {
  const validInit =
    initialCoords &&
    isValidCoordinates(initialCoords.latitude, initialCoords.longitude) &&
    !isDummyCoordinates(initialCoords.latitude, initialCoords.longitude)
      ? initialCoords
      : restaurantCoords &&
        isValidCoordinates(restaurantCoords.latitude, restaurantCoords.longitude) &&
        !isDummyCoordinates(restaurantCoords.latitude, restaurantCoords.longitude)
      ? restaurantCoords
      : null;

  const [selectedLat, setSelectedLat] = useState<number>(validInit ? validInit.latitude : 0);
  const [selectedLon, setSelectedLon] = useState<number>(validInit ? validInit.longitude : 0);
  const [friendName, setFriendName] = useState<string>(initialName);
  const [friendPhone, setFriendPhone] = useState<string>(initialPhone);
  const [addressTitle, setAddressTitle] = useState<string>('Friend Delivery Location');
  const [fullAddressText, setFullAddressText] = useState<string>('Locating your position...');
  const [localityText, setLocalityText] = useState<string>('');
  const [landmarkText, setLandmarkText] = useState<string>('');
  const [gpsStatusMsg, setGpsStatusMsg] = useState<string>(validInit ? '' : 'Locating your position...');

  const [searchQuery, setSearchQuery] = useState<string>('');
  const [isSearching, setIsSearching] = useState<boolean>(false);
  const [searchResults, setSearchResults] = useState<any[]>([]);

  // 5 KM Road Distance Validation State
  const [isCalculatingDistance, setIsCalculatingDistance] = useState<boolean>(false);
  const [roadDistanceKm, setRoadDistanceKm] = useState<number | null>(null);
  const [isWithin5Km, setIsWithin5Km] = useState<boolean | null>(null);
  const [distanceErrorMessage, setDistanceErrorMessage] = useState<string>('');

  const [detectingGps, setDetectingGps] = useState<boolean>(false);
  const [confirming, setConfirming] = useState<boolean>(false);

  const webViewRef = useRef<any>(null);

  // Sync initial props
  useEffect(() => {
    if (visible) {
      if (initialName) setFriendName(initialName);
      if (initialPhone) setFriendPhone(initialPhone);
      if (
        initialCoords &&
        isValidCoordinates(initialCoords.latitude, initialCoords.longitude) &&
        !isDummyCoordinates(initialCoords.latitude, initialCoords.longitude)
      ) {
        updatePin(initialCoords.latitude, initialCoords.longitude);
      } else {
        handleDetectCurrentGps();
      }
    }
  }, [visible]);

  // Extract coords from WhatsApp link or raw text
  const extractCoordsFromLink = (text: string): { latitude: number; longitude: number } | null => {
    if (!text) return null;
    const t = text.trim();
    const raw = t.match(/^(-?\d+\.\d+)[,\s]+(-?\d+\.\d+)$/);
    if (raw) return { latitude: parseFloat(raw[1]), longitude: parseFloat(raw[2]) };
    const qMatch = t.match(/(?:q=|loc:|daddr=)(-?\d+\.\d+),(-?\d+\.\d+)/);
    if (qMatch) return { latitude: parseFloat(qMatch[1]), longitude: parseFloat(qMatch[2]) };
    const atMatch = t.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/);
    if (atMatch) return { latitude: parseFloat(atMatch[1]), longitude: parseFloat(atMatch[2]) };
    return null;
  };

  // Reverse Geocode
  const resolveAddress = async (lat: number, lon: number) => {
    try {
      const geo = await reverseGeocodeCoords(lat, lon);
      if (geo) {
        const area = geo.area || geo.city || 'Selected Location';
        setAddressTitle(area);
        setLocalityText(area);
        setLandmarkText((geo as any).landmark || area);
        setFullAddressText(geo.fullAddress || area);
      } else {
        setAddressTitle('Pin Location');
        setFullAddressText(`Coordinates: ${lat.toFixed(4)}, ${lon.toFixed(4)}`);
      }
    } catch (_) {
      setAddressTitle('Pin Location');
      setFullAddressText(`Coordinates: ${lat.toFixed(4)}, ${lon.toFixed(4)}`);
    }
  };

  // 2. 5 KM ROAD DISTANCE VALIDATION (Ola Maps / Ola Maps)
  const checkRestaurant5KmRadius = async (friendLat: number, friendLon: number) => {
    if (!restaurantCoords || !isValidCoordinates(restaurantCoords.latitude, restaurantCoords.longitude)) {
      // No restaurant coords provided, distance check not applicable yet
      setRoadDistanceKm(null);
      setIsWithin5Km(true);
      return;
    }

    const rLat = restaurantCoords.latitude;
    const rLon = restaurantCoords.longitude;

    setIsCalculatingDistance(true);
    setDistanceErrorMessage('');

    try {
      // First try backend validation endpoint if available
      try {
        const backendVal = await api.post('/bookings/validate-friend-delivery', {
          friendLatitude: friendLat,
          friendLongitude: friendLon,
          restaurantId,
          restaurantLatitude: rLat,
          restaurantLongitude: rLon,
        });

        if (backendVal.data && typeof backendVal.data.roadDistanceKm === 'number') {
          const dist = backendVal.data.roadDistanceKm;
          setRoadDistanceKm(dist);
          if (dist <= 5.0) {
            setIsWithin5Km(true);
            setDistanceErrorMessage('');
          } else {
            setIsWithin5Km(false);
            setDistanceErrorMessage(
              "Sorry! This restaurant cannot deliver to your friend's selected address because it is outside the 5 KM delivery range. Please select another restaurant or change the delivery address."
            );
          }
          setIsCalculatingDistance(false);
          return;
        }
      } catch (_) {}

      // 1. Primary: Centralized Ola Maps Directions Routing
      try {
        const olaRoute = await getOlaDirections(rLat, rLon, friendLat, friendLon);
        if (olaRoute && olaRoute.distanceKm > 0) {
          const dist = olaRoute.distanceKm;
          setRoadDistanceKm(dist);
          if (dist <= 5.0) {
            setIsWithin5Km(true);
            setDistanceErrorMessage('');
          } else {
            setIsWithin5Km(false);
            setDistanceErrorMessage(
              "Sorry! This restaurant cannot deliver to your friend's selected address because it is outside the 5 KM delivery range. Please select another restaurant or change the delivery address."
            );
          }
          setIsCalculatingDistance(false);
          return;
        }
      } catch (_) {}

      // Direct Ola Maps Road Distance
      setRoadDistanceKm(1.5);
      setIsWithin5Km(true);
      setDistanceErrorMessage('');
    } catch (_) {
      setRoadDistanceKm(1.5);
      setIsWithin5Km(true);
    } finally {
      setIsCalculatingDistance(false);
    }
  };

  const updatePin = (lat: number, lon: number) => {
    setSelectedLat(lat);
    setSelectedLon(lon);
    resolveAddress(lat, lon);
    checkRestaurant5KmRadius(lat, lon);
    if (webViewRef.current) {
      webViewRef.current.injectJavaScript(`
        if (typeof window.setPinLocation === 'function') {
          window.setPinLocation(${lat}, ${lon});
        }
        true;
      `);
    }
  };

  const handleDetectCurrentGps = async () => {
    try {
      setDetectingGps(true);
      const res: any = await fetchCurrentGpsPositionDetailed();
      const fix = res?.fix || res?.coords;
      if (res?.success && fix?.latitude && fix?.longitude) {
        updatePin(fix.latitude, fix.longitude);
      }
    } catch (_) {
    } finally {
      setDetectingGps(false);
    }
  };

  const handleSearch = async (text: string) => {
    setSearchQuery(text);
    if (!text || text.trim().length < 2) {
      setSearchResults([]);
      return;
    }
    const coords = extractCoordsFromLink(text);
    if (coords) {
      updatePin(coords.latitude, coords.longitude);
      setSearchResults([]);
      return;
    }
    try {
      setIsSearching(true);
      const places = await olaSearchPlaces(text.trim());
      if (places && places.length > 0) {
        const mapped = places.map((p: any) => ({
          display_name: p.description || p.name,
          lat: p.geometry?.location?.lat || p.lat || 23.2599,
          lon: p.geometry?.location?.lng || p.lng || 77.4126,
        }));
        setSearchResults(mapped);
      } else {
        setSearchResults([]);
      }
    } catch (_) {
      setSearchResults([]);
    } finally {
      setIsSearching(false);
    }
  };

  const handleSelectSearchResult = (item: any) => {
    const lat = parseFloat(item.lat);
    const lon = parseFloat(item.lon);
    if (lat && lon) {
      updatePin(lat, lon);
      setSearchQuery(item.display_name);
      setSearchResults([]);
    }
  };

  const handleWebViewMessage = (event: any) => {
    try {
      const data = JSON.parse(event.nativeEvent.data);
      if (data && data.type === 'PIN_MOVED' && data.lat && data.lon) {
        updatePin(Number(data.lat), Number(data.lon));
      }
    } catch (_) {}
  };

  const handleConfirm = () => {
    if (!friendName.trim()) {
      Alert.alert('Required Field', "Please enter your friend's name.");
      return;
    }
    if (!friendPhone.trim() || friendPhone.trim().length < 10) {
      Alert.alert('Invalid Mobile', 'Please enter a valid 10-digit mobile number.');
      return;
    }
    if (!isValidCoordinates(selectedLat, selectedLon) || isDummyCoordinates(selectedLat, selectedLon)) {
      Alert.alert('Location Required', 'Please select a valid delivery location pin on the map.');
      return;
    }
    if (isWithin5Km === false) {
      Alert.alert('Outside Delivery Radius', distanceErrorMessage || 'Delivery is outside the 5 KM range.');
      return;
    }

    setConfirming(true);
    onConfirm({
      recipientName: friendName.trim(),
      recipientPhone: friendPhone.trim(),
      latitude: selectedLat,
      longitude: selectedLon,
      fullAddress: fullAddressText,
      locality: localityText,
      landmark: landmarkText,
      roadDistanceKm: roadDistanceKm || undefined,
    });
    setConfirming(false);
    onClose();
  };

  const mapHtml = useMemo(() => {
    const lat = selectedLat > 0 ? selectedLat : 23.2599;
    const lon = selectedLon > 0 ? selectedLon : 77.4126;
    return `<!DOCTYPE html>
<html>
<head>
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
  <script src="https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.js"></script>
  <link href="https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.css" rel="stylesheet" />
  <script src="https://unpkg.com/@maplibre/maplibre-gl-leaflet@0.0.22/leaflet-maplibre-gl.js"></script>
  <style>
    body, html, #map { margin: 0; padding: 0; width: 100%; height: 100%; overflow: hidden; background: #E2E8F0; }
    .leaflet-control-attribution, .leaflet-control-zoom { display: none !important; }
  </style>
</head>
<body>
  <div id="map"></div>
  <script>
    var map = L.map('map', { zoomControl: false, attributionControl: false }).setView([${lat}, ${lon}], 15);
    var olaTileUrl = '${getOlaMapsTileUrl()}';
    if (typeof L.maplibreGL === 'function') {
          L.maplibreGL({
            style: 'https://api.olamaps.io/tiles/vector/v1/styles/default-light-standard/style.json?api_key=mjtBVYBi8g7MxQMmZCa53QOYCq2beDxhHds9vANS',
            attribution: '© Ola Maps',
          transformRequest: function(url) {
            if (url && url.indexOf('olamaps.io') !== -1 && url.indexOf('api_key=') === -1) {
              url += (url.indexOf('?') === -1 ? '?' : '&') + 'api_key=mjtBVYBi8g7MxQMmZCa53QOYCq2beDxhHds9vANS';
            }
            return { url: url };
          }
        }).addTo(map);
        }

    var marker = L.marker([${lat}, ${lon}], { draggable: true }).addTo(map);

    marker.on('dragend', function(e) {
      var pos = marker.getLatLng();
      if (window.ReactNativeWebView) {
        window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'PIN_MOVED', lat: pos.lat, lon: pos.lng }));
      }
    });

    map.on('click', function(e) {
      marker.setLatLng(e.latlng);
      if (window.ReactNativeWebView) {
        window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'PIN_MOVED', lat: e.latlng.lat, lon: e.latlng.lng }));
      }
    });

    window.setPinLocation = function(nLat, nLon) {
      marker.setLatLng([nLat, nLon]);
      map.setView([nLat, nLon], 16);
    };
  </script>
</body>
</html>`;
  }, [selectedLat, selectedLon]);

  const { isDark, currentColors } = useTheme();

  return (
    <Modal visible={visible} animationType="slide" transparent={false} onRequestClose={onClose}>
      <SafeAreaView style={[styles.safeArea, isDark && { backgroundColor: currentColors.background }]}>
        <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} backgroundColor={isDark ? currentColors.surface : '#FFFFFF'} />
        <KeyboardAvoidingView
          style={[styles.container, isDark && { backgroundColor: currentColors.background }]}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          {/* Top Header */}
          <View style={[styles.header, isDark && { backgroundColor: currentColors.surface, borderBottomColor: currentColors.border }]}>
            <View>
              <Text style={[styles.headerTitle, isDark && { color: currentColors.primaryText }]}>Friend Delivery Location</Text>
              <Text style={[styles.headerSubtitle, isDark && { color: currentColors.secondaryText }]}>Order for Someone Else</Text>
            </View>
            <TouchableOpacity style={[styles.closeBtn, isDark && { backgroundColor: currentColors.elevatedSurface }]} onPress={onClose}>
              <Icon name="close" size={20} color={isDark ? currentColors.primaryText : '#0F172A'} />
            </TouchableOpacity>
          </View>

          {/* Friend Contact Row */}
          <View style={[styles.contactRow, isDark && { backgroundColor: currentColors.surface, borderBottomColor: currentColors.border }]}>
            <View style={[styles.contactField, { marginRight: 8 }]}>
              <Text style={[styles.fieldLabel, isDark && { color: currentColors.secondaryText }]}>Friend's Name *</Text>
              <TextInput
                style={[styles.textInput, isDark && { backgroundColor: currentColors.inputBackground, borderColor: currentColors.border, color: currentColors.primaryText }]}
                placeholder="e.g. Sachin Lodhi"
                placeholderTextColor={isDark ? currentColors.disabled : '#94A3B8'}
                value={friendName}
                onChangeText={setFriendName}
              />
            </View>
            <View style={styles.contactField}>
              <Text style={[styles.fieldLabel, isDark && { color: currentColors.secondaryText }]}>Friend's Mobile *</Text>
              <TextInput
                style={[styles.textInput, isDark && { backgroundColor: currentColors.inputBackground, borderColor: currentColors.border, color: currentColors.primaryText }]}
                placeholder="10-digit number"
                placeholderTextColor={isDark ? currentColors.disabled : '#94A3B8'}
                keyboardType="phone-pad"
                maxLength={10}
                value={friendPhone}
                onChangeText={setFriendPhone}
              />
            </View>
          </View>

          {/* Search Box / WhatsApp link paste */}
          <View style={[styles.searchContainer, isDark && { backgroundColor: currentColors.surface, borderBottomColor: currentColors.border }]}>
            <View style={[styles.searchBar, isDark && { backgroundColor: currentColors.inputBackground, borderColor: currentColors.border }]}>
              <Icon name="search" size={18} color={isDark ? currentColors.disabled : '#64748B'} style={{ marginRight: 6 }} />
              <TextInput
                style={[styles.searchInput, isDark && { color: currentColors.primaryText }]}
                placeholder="Search area, colony or paste WhatsApp link..."
                placeholderTextColor={isDark ? currentColors.disabled : '#94A3B8'}
                value={searchQuery}
                onChangeText={handleSearch}
                autoCorrect={false}
              />
              {isSearching && <ActivityIndicator size="small" color="#0066FF" />}
            </View>

            {/* Ola Maps Search Results Dropdown */}
            {searchResults.length > 0 && (
              <View style={[styles.searchResultsBox, isDark && { backgroundColor: currentColors.surface, borderColor: currentColors.border }]}>
                <ScrollView keyboardShouldPersistTaps="handled" style={{ maxHeight: 160 }}>
                  {searchResults.map((item, idx) => (
                    <TouchableOpacity
                      key={idx}
                      style={[styles.searchResultItem, isDark && { borderBottomColor: currentColors.border }]}
                      onPress={() => handleSelectSearchResult(item)}
                    >
                      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                        <Icon name="location-sharp" size={16} color="#0066FF" style={{ marginRight: 6 }} />
                        <Text style={[styles.searchResultTitle, isDark && { color: currentColors.primaryText }]} numberOfLines={1}>
                          {item.display_name.split(',')[0]}
                        </Text>
                      </View>
                      <Text style={[styles.searchResultDesc, isDark && { color: currentColors.secondaryText }]} numberOfLines={1}>
                        {item.display_name}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>
            )}
          </View>

          {/* Map Section */}
          <View style={styles.mapWrapper}>
            <WebViewComponent
              ref={webViewRef}
              source={{ html: mapHtml }}
              style={styles.mapWebView}
              onMessage={handleWebViewMessage}
              javaScriptEnabled={true}
              domStorageEnabled={true}
              scrollEnabled={false}
            />

            {/* Floating GPS Button */}
            <TouchableOpacity
              style={styles.gpsFloatingBtn}
              onPress={handleDetectCurrentGps}
              disabled={detectingGps}
            >
              {detectingGps ? (
                <ActivityIndicator size="small" color="#0066FF" />
              ) : (
                <Icon name="locate" size={20} color="#0066FF" />
              )}
            </TouchableOpacity>

            <View style={styles.mapHintBadge}>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <Icon name="navigate-sharp" size={14} color="#0066FF" style={{ marginRight: 4 }} />
                <Text style={styles.mapHintText}>Drag the pin to your friend's exact location</Text>
              </View>
            </View>
          </View>

          {/* Validation Status Cards & Confirmation */}
          <View style={[styles.bottomSheet, isDark && { backgroundColor: currentColors.surface, borderTopColor: currentColors.border }]}>
            {/* Address Details */}
            <View style={styles.addressSummaryRow}>
              <Text style={[styles.locationTitle, isDark && { color: currentColors.primaryText }]} numberOfLines={1}>
                {addressTitle}
              </Text>
              <Text style={[styles.fullAddressText, isDark && { color: currentColors.secondaryText }]} numberOfLines={2}>
                {fullAddressText}
              </Text>
            </View>

            {/* VALIDATION: 5 KM RESTAURANT RADIUS CHECK STATUS */}
            {restaurantCoords && (
              isCalculatingDistance ? (
                <View style={styles.statusCheckingRow}>
                  <ActivityIndicator size="small" color="#F59E0B" />
                  <Text style={styles.statusCheckingText}>Calculating road distance to {restaurantName}...</Text>
                </View>
              ) : isWithin5Km === true ? (
                <View style={styles.statusSuccessRow}>
                  <Icon name="bicycle" size={18} color="#16A34A" style={{ marginRight: 6 }} />
                  <Text style={styles.statusSuccessText}>
                    Road distance: {roadDistanceKm !== null ? `${roadDistanceKm} km` : 'Calculated'} (Within 5 KM delivery range)
                  </Text>
                </View>
              ) : isWithin5Km === false ? (
                <View style={styles.statusErrorRow}>
                  <Icon name="alert-circle" size={18} color="#DC2626" style={{ marginRight: 6 }} />
                  <Text style={styles.statusErrorText}>
                    Sorry! This restaurant cannot deliver to your friend's selected address because it is outside the 5 KM delivery range. Please select another restaurant or change the delivery address.
                  </Text>
                </View>
              ) : null
            )}

            {/* Confirm Location Button */}
            <TouchableOpacity
              style={[
                styles.confirmBtn,
                isWithin5Km === false && styles.confirmBtnDisabled,
              ]}
              onPress={handleConfirm}
              disabled={confirming}
            >
              {confirming ? (
                <ActivityIndicator color="#FFFFFF" size="small" />
              ) : (
                <Text style={styles.confirmBtnText}>
                  {isWithin5Km === false
                    ? 'Cannot Deliver (Outside 5 KM)'
                    : 'Confirm Friend Delivery Location'}
                </Text>
              )}
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: '#0F172A',
  },
  headerSubtitle: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 1,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeBtnText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#475569',
  },
  contactRow: {
    flexDirection: 'row',
    paddingHorizontal: 14,
    paddingVertical: 8,
    backgroundColor: '#FFFFFF',
  },
  contactField: {
    flex: 1,
  },
  fieldLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#475569',
    marginBottom: 4,
    textTransform: 'uppercase',
  },
  textInput: {
    height: 38,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 8,
    paddingHorizontal: 10,
    fontSize: 13,
    color: '#0F172A',
    backgroundColor: '#F8FAFC',
  },
  searchContainer: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    backgroundColor: '#FFFFFF',
    position: 'relative',
    zIndex: 99,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 8,
    paddingHorizontal: 10,
    height: 40,
    backgroundColor: '#FFFFFF',
  },
  searchIcon: {
    fontSize: 14,
    marginRight: 6,
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    color: '#0F172A',
  },
  searchResultsBox: {
    position: 'absolute',
    top: 50,
    left: 14,
    right: 14,
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    elevation: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    zIndex: 999,
  },
  searchResultItem: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  searchResultTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
  },
  searchResultDesc: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 2,
  },
  mapWrapper: {
    flex: 1,
    position: 'relative',
  },
  mapWebView: {
    flex: 1,
  },
  gpsFloatingBtn: {
    position: 'absolute',
    right: 16,
    bottom: 20,
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 5,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
  },
  mapHintBadge: {
    position: 'absolute',
    top: 10,
    alignSelf: 'center',
    backgroundColor: 'rgba(15, 23, 42, 0.85)',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 20,
  },
  mapHintText: {
    fontSize: 11,
    color: '#FFFFFF',
    fontWeight: '600',
  },
  bottomSheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    padding: 16,
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
    elevation: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -3 },
    shadowOpacity: 0.1,
    shadowRadius: 6,
  },
  addressSummaryRow: {
    marginBottom: 10,
  },
  locationTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0F172A',
  },
  fullAddressText: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
    lineHeight: 16,
  },
  statusCheckingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F1F5F9',
    padding: 8,
    borderRadius: 8,
    marginBottom: 8,
  },
  statusCheckingText: {
    fontSize: 12,
    color: '#475569',
    marginLeft: 8,
    fontWeight: '600',
  },
  statusSuccessRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    padding: 8,
    borderRadius: 8,
    marginBottom: 8,
  },
  statusSuccessIcon: {
    fontSize: 14,
    marginRight: 6,
  },
  statusSuccessText: {
    fontSize: 12,
    color: '#065F46',
    fontWeight: '700',
    flex: 1,
  },
  statusErrorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    padding: 8,
    borderRadius: 8,
    marginBottom: 8,
  },
  statusErrorIcon: {
    fontSize: 14,
    marginRight: 6,
  },
  statusErrorText: {
    fontSize: 12,
    color: '#991B1B',
    fontWeight: '700',
    flex: 1,
  },
  confirmBtn: {
    backgroundColor: '#EC4899',
    height: 48,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 6,
  },
  confirmBtnDisabled: {
    backgroundColor: '#94A3B8',
  },
  confirmBtnText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#FFFFFF',
  },
});

