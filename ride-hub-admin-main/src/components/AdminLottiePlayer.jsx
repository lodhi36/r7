import { createSignal, createEffect, onCleanup } from 'solid-js';
import lottie from 'lottie-web';

export const AdminLottiePlayer = (props) => {
  let containerRef;
  let animInstance = null;
  const [loadError, setLoadError] = createSignal(false);

  const speed = () => props.speed ?? 1.0;
  const loop = () => props.loop !== false;
  const autoplay = () => props.autoplay !== false;
  const className = () => props.className || 'w-full h-full';

  createEffect(() => {
    const src = props.src;
    let isCancelled = false;
    setLoadError(false);

    if (animInstance) {
      try { animInstance.destroy(); } catch (_) {}
      animInstance = null;
    }

    if (!src || !containerRef) return;

    const renderAnimation = (animData, animPath) => {
      if (isCancelled || !containerRef) return;
      try {
        containerRef.innerHTML = '';
        const animConfig = {
          container: containerRef,
          renderer: 'svg',
          loop: loop(),
          autoplay: autoplay(),
          rendererSettings: {
            preserveAspectRatio: 'xMidYMid meet',
          },
        };

        if (animData) {
          animConfig.animationData = animData;
        } else if (animPath) {
          animConfig.path = animPath;
        }

        const anim = lottie.loadAnimation(animConfig);
        animInstance = anim;
        if (anim && anim.setSpeed) {
          anim.setSpeed(speed());
        }
        anim.addEventListener('DOMLoaded', () => {
          if (!isCancelled) setLoadError(false);
        });
        anim.addEventListener('data_failed', () => {
          if (!isCancelled) setLoadError(true);
        });
        anim.addEventListener('error', () => {
          if (!isCancelled) setLoadError(true);
        });
      } catch (err) {
        if (!isCancelled) setLoadError(true);
      }
    };

    if (typeof src === 'object' && src !== null) {
      renderAnimation(src, null);
    } else if (typeof src === 'string') {
      const trimmed = src.trim();
      if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
        try {
          const parsed = JSON.parse(trimmed);
          renderAnimation(parsed, null);
          return;
        } catch (_) {}
      }

      fetch(trimmed)
        .then((res) => {
          if (!res.ok) throw new Error('Fetch failed');
          return res.json();
        })
        .then((data) => {
          if (!isCancelled) renderAnimation(data, null);
        })
        .catch(() => {
          if (!isCancelled) renderAnimation(null, trimmed);
        });
    }

    onCleanup(() => {
      isCancelled = true;
      if (animInstance) {
        try { animInstance.destroy(); } catch (_) {}
        animInstance = null;
      }
    });
  });

  return (
    <>
      {loadError() ? (
        <div class="w-full h-full flex items-center justify-center text-xs text-rose-400 font-bold p-3 text-center">
          ⚠️ Failed to load animation
        </div>
      ) : (
        <div ref={containerRef} class={className()} />
      )}
    </>
  );
};

export default AdminLottiePlayer;
