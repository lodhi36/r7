import React, { useMemo, useRef, memo, useCallback } from 'react';
import { View, StyleSheet, StyleProp, ViewStyle, DimensionValue } from 'react-native';
import { WebView } from 'react-native-webview';
import { resolveUploadUrl, LOCAL_URL, getDynamicServerUrl } from '../config/apiConfig';
import { LOTTIE_WEB_PLAYER_JS } from '../assets/lottie_player';

interface LottieAnimationProps {
  source: any;
  width?: DimensionValue;
  height?: DimensionValue;
  style?: StyleProp<ViewStyle>;
  loop?: boolean;
  autoplay?: boolean;
  autoPlay?: boolean;
  speed?: number;
  preserveAspectRatio?: string;
  isPlaying?: boolean;
  renderer?: 'svg' | 'canvas' | 'html';
  onLoad?: () => void;
  onError?: (err: any) => void;
}

const INLINE_JSON_LIMIT = 350000; // Keep WebView initial HTML safely below Android Binder IPC (~1MB) limit
const CHUNK_SIZE = 180000;

const LottieAnimationComponent: React.FC<LottieAnimationProps> = ({
  source,
  width = '100%',
  height = 200,
  style,
  loop = true,
  autoplay = true,
  autoPlay,
  speed = 1.0,
  preserveAspectRatio = 'xMidYMid meet',
  isPlaying,
  renderer,
  onLoad,
  onError,
}) => {
  const effectiveAutoplay = autoPlay !== undefined ? autoPlay : autoplay;
  const webViewRef = useRef<WebView>(null);
  const largePayloadRef = useRef<string | null>(null);

  // Extract remote URL if source is string URL or { uri }
  const remoteUrl = useMemo(() => {
    if (!source) return null;
    let u: string | null = null;
    if (typeof source === 'string') {
      const trimmed = source.trim();
      if (trimmed.startsWith('http://') || trimmed.startsWith('https://') || trimmed.startsWith('/')) {
        u = trimmed;
      }
    } else if (source?.uri && typeof source.uri === 'string') {
      u = source.uri.trim();
    }
    if (!u) return null;
    return resolveUploadUrl(u) || u;
  }, [source]);

  // Is source direct JSON object or JSON string?
  const directData = useMemo(() => {
    if (!source) return null;
    if (typeof source === 'string') {
      const trimmed = source.trim();
      if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
        try {
          const parsed = JSON.parse(trimmed);
          if (parsed && (parsed.v || parsed.layers || parsed.assets)) return parsed;
        } catch (_) {}
      }
      return null;
    }
    if (typeof source === 'object' && !source.uri && (source.v || source.layers || source.assets)) {
      return source;
    }
    return null;
  }, [source]);

  // Handle dynamic play/pause commands to WebView
  React.useEffect(() => {
    if (isPlaying !== undefined && webViewRef.current) {
      if (isPlaying) {
        webViewRef.current.injectJavaScript('if (window.currentAnimInstance) { window.currentAnimInstance.play(); } true;');
      } else {
        webViewRef.current.injectJavaScript('if (window.currentAnimInstance) { window.currentAnimInstance.pause(); } true;');
      }
    }
  }, [isPlaying]);

  // Handle dynamic speed changes via JS injection without recreating WebView
  React.useEffect(() => {
    if (speed !== undefined && webViewRef.current) {
      webViewRef.current.injectJavaScript(`if (window.currentAnimInstance && window.currentAnimInstance.setSpeed) { window.currentAnimInstance.setSpeed(${speed}); } true;`);
    }
  }, [speed]);

  const htmlContent = useMemo(() => {
    largePayloadRef.current = null;
    if (!directData && !remoteUrl) return '';

    let inlineDataScript = '';
    let usesChunkedPayload = false;

    if (directData && !remoteUrl) {
      try {
        const serialized = JSON.stringify(directData);
        if (serialized.length < INLINE_JSON_LIMIT) {
          inlineDataScript = `window.__startLottie(${serialized}, null);`;
        } else {
          largePayloadRef.current = serialized;
          usesChunkedPayload = true;
        }
      } catch (_) {}
    }

    const forcedRenderer = renderer || '';
    const initialPlay = isPlaying !== undefined ? isPlaying : effectiveAutoplay;
    const safeUrlLiteral = remoteUrl ? JSON.stringify(remoteUrl) : 'null';

    return `
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8" />
          <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
          <style>
            * {
              margin: 0;
              padding: 0;
              box-sizing: border-box;
              background-color: transparent !important;
            }
            html, body {
              width: 100%;
              height: 100%;
              background-color: transparent !important;
              background: transparent !important;
              overflow: hidden;
              display: flex;
              align-items: center;
              justify-content: center;
            }
            #lottie-box {
              width: 100%;
              height: 100%;
              display: flex;
              align-items: center;
              justify-content: center;
              position: relative;
            }
            svg, canvas {
              width: 100% !important;
              height: 100% !important;
              position: absolute !important;
              top: 0 !important;
              left: 0 !important;
              transform-origin: center center;
              object-fit: cover;
              image-rendering: -webkit-optimize-contrast;
              image-rendering: high-quality;
            }
          </style>
          <script>${LOTTIE_WEB_PLAYER_JS}</script>
        </head>
        <body>
          <div id="lottie-box"></div>
          <script>
            (function() {
              var notified = false;
              function postMsg(obj) {
                try {
                  if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
                    window.ReactNativeWebView.postMessage(JSON.stringify(obj));
                  }
                } catch (_) {}
              }
              function notifyReady() {
                if (notified) return;
                notified = true;
                postMsg({ type: 'LOTTIE_LOADED' });
              }
              function setupCanvasSmoothing(container) {
                var c = container.querySelector('canvas');
                if (c && c.getContext) {
                  var ctx = c.getContext('2d');
                  if (ctx) {
                    ctx.imageSmoothingEnabled = true;
                    ctx.imageSmoothingQuality = 'high';
                  }
                }
              }

              window.__startLottie = function(animData, pathUrl) {
                var container = document.getElementById('lottie-box');
                var player = window.lottie || window.bodymovin;
                if (!container || !player) {
                  postMsg({ type: 'LOTTIE_ERROR', error: 'Lottie player missing' });
                  return;
                }
                try {
                  if (window.currentAnimInstance && window.currentAnimInstance.destroy) {
                    window.currentAnimInstance.destroy();
                  }
                  container.innerHTML = '';
                  var autoRenderer = '${forcedRenderer}' || ((animData && animData.assets && animData.assets.length > 5) || (!animData && pathUrl) ? 'canvas' : 'svg');
                  var dpr = Math.min(window.devicePixelRatio || 2, 3);
                  var animOptions = {
                    container: container,
                    renderer: autoRenderer,
                    loop: ${loop},
                    autoplay: ${initialPlay},
                    rendererSettings: {
                      preserveAspectRatio: '${preserveAspectRatio}',
                      progressiveLoad: true,
                      hideOnTransparent: false,
                      clearCanvas: true,
                      dpr: dpr
                    }
                  };
                  if (animData) {
                    animOptions.animationData = animData;
                  } else if (pathUrl) {
                    animOptions.path = pathUrl;
                  } else {
                    postMsg({ type: 'LOTTIE_ERROR', error: 'Empty lottie source' });
                    return;
                  }

                  var animInstance = player.loadAnimation(animOptions);
                  window.currentAnimInstance = animInstance;
                  if (animInstance && animInstance.setSpeed) {
                    animInstance.setSpeed(${speed});
                  }
                  ${initialPlay ? '' : 'if (animInstance) { animInstance.pause(); }'}

                  animInstance.addEventListener('DOMLoaded', function() {
                    setupCanvasSmoothing(container);
                    notifyReady();
                  });
                  animInstance.addEventListener('data_ready', function() {
                    setupCanvasSmoothing(container);
                  });
                  animInstance.addEventListener('firstFrame', function() {
                    setupCanvasSmoothing(container);
                    notifyReady();
                  });
                  animInstance.addEventListener('data_failed', function() {
                    postMsg({ type: 'LOTTIE_ERROR', error: 'Failed to load Lottie data' });
                  });
                  animInstance.addEventListener('error', function(e) {
                    postMsg({ type: 'LOTTIE_ERROR', error: String(e || 'Lottie render error') });
                  });
                } catch (e) {
                  postMsg({ type: 'LOTTIE_ERROR', error: String(e) });
                }
              };

              window.__lottieChunks = [];
              window.__finishChunkedLottie = function() {
                try {
                  var raw = window.__lottieChunks.join('');
                  window.__lottieChunks = [];
                  var parsed = JSON.parse(raw);
                  window.__startLottie(parsed, null);
                } catch (e) {
                  postMsg({ type: 'LOTTIE_ERROR', error: String(e) });
                }
              };

              var targetUrl = ${safeUrlLiteral};
              if (targetUrl) {
                // Fetch once inside Chromium WebView (uses HTTP disk cache, avoids double download & Binder IPC limit)
                fetch(targetUrl)
                  .then(function(res) {
                    if (!res.ok) throw new Error('HTTP ' + res.status);
                    return res.json();
                  })
                  .then(function(json) {
                    window.__startLottie(json, null);
                  })
                  .catch(function() {
                    window.__startLottie(null, targetUrl);
                  });
              } else if (!${usesChunkedPayload}) {
                ${inlineDataScript}
              }
            })();
          </script>
        </body>
      </html>
    `;
  }, [directData, remoteUrl, loop, effectiveAutoplay, speed, preserveAspectRatio, isPlaying, renderer]);

  const handleLoadEnd = useCallback(() => {
    const raw = largePayloadRef.current;
    if (!raw || !webViewRef.current) return;
    for (let i = 0; i < raw.length; i += CHUNK_SIZE) {
      const piece = JSON.stringify(raw.slice(i, i + CHUNK_SIZE));
      webViewRef.current.injectJavaScript(`if (window.__lottieChunks) { window.__lottieChunks.push(${piece}); } true;`);
    }
    webViewRef.current.injectJavaScript('if (window.__finishChunkedLottie) { window.__finishChunkedLottie(); } true;');
  }, []);

  const webViewSource = useMemo(() => {
    if (!htmlContent) return null;
    return { html: htmlContent, baseUrl: getDynamicServerUrl() || LOCAL_URL };
  }, [htmlContent]);

  if (!source) return null;

  return (
    <View style={[{ width, height, overflow: 'hidden', backgroundColor: 'transparent' }, style]}>
      {webViewSource ? (
        <WebView
          ref={webViewRef as any}
          originWhitelist={['*']}
          source={webViewSource}
          onLoadEnd={handleLoadEnd}
          onMessage={(event) => {
            try {
              const data = JSON.parse(event.nativeEvent.data);
              if (data.type === 'LOTTIE_LOADED' && onLoad) {
                onLoad();
              } else if (data.type === 'LOTTIE_ERROR' && onError) {
                onError(data.error);
              }
            } catch (_) {}
          }}
          style={[styles.webView, { opacity: 0.99 }]}
          containerStyle={styles.webViewContainer}
          scrollEnabled={false}
          showsHorizontalScrollIndicator={false}
          showsVerticalScrollIndicator={false}
          overScrollMode="never"
          javaScriptEnabled={true}
          domStorageEnabled={true}
          scalesPageToFit={false}
          transparent={true}
          mixedContentMode="always"
          androidLayerType="hardware"
          allowFileAccess={true}
          allowUniversalAccessFromFileURLs={true}
        />
      ) : (
        <View style={{ flex: 1, backgroundColor: 'transparent' }} />
      )}
    </View>
  );
};

export const LottieAnimation = memo(LottieAnimationComponent, (prev, next) => {
  const prevIsRemote = typeof prev.source === 'string' || typeof prev.source?.uri === 'string';
  const nextIsRemote = typeof next.source === 'string' || typeof next.source?.uri === 'string';
  if (prevIsRemote !== nextIsRemote) return false;
  if (prevIsRemote) {
    const prevSrc = typeof prev.source === 'string' ? prev.source : prev.source?.uri;
    const nextSrc = typeof next.source === 'string' ? next.source : next.source?.uri;
    if (prevSrc !== nextSrc) return false;
  } else if (prev.source !== next.source) {
    return false;
  }
  if (prev.width !== next.width || prev.height !== next.height) return false;
  if (prev.loop !== next.loop) return false;
  if (prev.isPlaying !== next.isPlaying) return false;
  if (prev.autoplay !== next.autoplay || prev.autoPlay !== next.autoPlay) return false;
  if (prev.preserveAspectRatio !== next.preserveAspectRatio) return false;
  if (prev.renderer !== next.renderer) return false;
  return true;
});

const styles = StyleSheet.create({
  webView: {
    backgroundColor: 'transparent',
    flex: 1,
  },
  webViewContainer: {
    backgroundColor: 'transparent',
    flex: 1,
  },
});

export default LottieAnimation;
