import React, { useRef, useEffect, useState } from 'react';

export const VideoDatamosh: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [smearIntensity, setSmearIntensity] = useState(0.85);
  const [rgbOffset, setRgbOffset] = useState(4);
  const [meltMode, setMeltMode] = useState(true);
  const [videoSrc, setVideoSrc] = useState<string>('');
  const [videoDuration, setVideoDuration] = useState<number>(0);
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [isLoaded, setIsLoaded] = useState<boolean>(false);
  const [fileName, setFileName] = useState<string>('Nessun video caricato');
  
  const prevFrameCanvasRef = useRef<HTMLCanvasElement | null>(null);

  // Draw initial or current paused frame
  const drawStaticFrame = () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (canvas.width !== video.videoWidth || canvas.height !== video.videoHeight) {
      canvas.width = video.videoWidth || 640;
      canvas.height = video.videoHeight || 360;
      if (prevFrameCanvasRef.current) {
        prevFrameCanvasRef.current.width = canvas.width;
        prevFrameCanvasRef.current.height = canvas.height;
      }
    }
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prevCanvas = document.createElement('canvas');
    prevFrameCanvasRef.current = prevCanvas;

    let animationFrameId: number;

    const render = () => {
      const video = videoRef.current;
      if (video) {
        setCurrentTime(video.currentTime);
        if (!video.paused && !video.ended) {
          if (canvas.width !== video.videoWidth || canvas.height !== video.videoHeight) {
            canvas.width = video.videoWidth || 640;
            canvas.height = video.videoHeight || 360;
            prevCanvas.width = canvas.width;
            prevCanvas.height = canvas.height;
          }

          const w = canvas.width;
          const h = canvas.height;

          ctx.drawImage(video, 0, 0, w, h);

          if (meltMode && prevCanvas.width > 0) {
            const prevCtx = prevCanvas.getContext('2d');
            if (prevCtx) {
              ctx.save();
              ctx.globalAlpha = smearIntensity;
              ctx.globalCompositeOperation = 'source-over';
              ctx.drawImage(prevCanvas, 0, 0, w, h);
              ctx.restore();
            }
          }

          if (rgbOffset > 0) {
            try {
              const imgData = ctx.getImageData(0, 0, w, h);
              const data = imgData.data;
              const shift = Math.floor(rgbOffset);
              for (let y = 0; y < h; y++) {
                for (let x = shift; x < w - shift; x++) {
                  const i = (y * w + x) * 4;
                  const iRedShift = (y * w + (x + shift)) * 4;
                  const iBlueShift = (y * w + (x - shift)) * 4;
                  data[i] = data[iRedShift];
                  data[i + 2] = data[iBlueShift + 2];
                }
              }
              ctx.putImageData(imgData, 0, 0);
            } catch (err) {
              console.warn("Canvas tainted by CORS remote video source:", err);
            }
          }

          const prevCtx = prevCanvas.getContext('2d');
          if (prevCtx) {
            prevCtx.clearRect(0, 0, w, h);
            prevCtx.drawImage(canvas, 0, 0, w, h);
          }
        }
      }
      animationFrameId = requestAnimationFrame(render);
    };

    animationFrameId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(animationFrameId);
    };
  }, [smearIntensity, rgbOffset, meltMode]);

  const handleVideoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const url = URL.createObjectURL(file);
      setVideoSrc(url);
      setFileName(file.name);
      setIsLoaded(false);
      // Force video element to load and show first frame
      setTimeout(() => {
        const vid = videoRef.current;
        if (vid) {
          vid.currentTime = 0.1;
          setTimeout(() => {
            vid.currentTime = 0;
            drawStaticFrame();
          }, 100);
        }
      }, 200);
    }
  };

  const handleSeek = (delta: number) => {
    const vid = videoRef.current;
    if (!vid) return;
    vid.currentTime = Math.max(0, Math.min(vid.duration, vid.currentTime + delta));
    setTimeout(drawStaticFrame, 50);
  };

  const handleJumpTo = (time: number) => {
    const vid = videoRef.current;
    if (!vid) return;
    vid.currentTime = time;
    setTimeout(drawStaticFrame, 50);
  };

  return (
    <div className="fixed inset-0 z-50 bg-stone-950/95 flex flex-col items-center justify-center p-6 text-stone-100 font-mono">
      <div className="w-full max-w-5xl flex items-center justify-between mb-4 border-b border-stone-800 pb-3">
        <div className="flex items-center gap-3">
          <span className="px-2.5 py-1 bg-red-600/20 text-red-400 border border-red-500/40 text-xs font-bold tracking-widest uppercase rounded">
            Zer0lab Vol. 1 Video
          </span>
          <h2 className="text-lg font-bold tracking-wider text-stone-200">Datamosh & Motion Lab</h2>
        </div>
        <button 
          onClick={onClose}
          className="px-4 py-1.5 bg-stone-800 hover:bg-stone-700 text-stone-300 rounded text-xs transition"
        >
          ✕ Chiudi / Torna allo Statico
        </button>
      </div>

      <div className="w-full max-w-5xl grid grid-cols-1 md:grid-cols-3 gap-6 flex-1 overflow-hidden pb-6">
        {/* Main Canvas Viewport */}
        <div className="md:col-span-2 bg-stone-900 border border-stone-800 rounded-lg flex flex-col items-center justify-center p-4 relative overflow-hidden">
          
          {/* Status / Loaded bar */}
          <div className="absolute top-3 left-3 right-3 flex items-center justify-between bg-stone-950/80 px-3 py-1.5 rounded border border-stone-800 text-[11px] text-stone-300">
            <span className="truncate max-w-[280px]">📄 {fileName}</span>
            <span className="text-amber-400 font-bold">
              {isLoaded ? `Pronto (${videoDuration.toFixed(1)}s)` : 'Caricamento / In attesa...'}
            </span>
          </div>

          <video 
            ref={videoRef} 
            src={videoSrc} 
            crossOrigin="anonymous"
            loop 
            muted 
            playsInline 
            className="hidden"
            onLoadedData={(e) => {
              const vid = e.currentTarget;
              setVideoDuration(vid.duration);
              setIsLoaded(true);
              vid.currentTime = 0.05; 
              setTimeout(() => {
                vid.currentTime = 0;
                drawStaticFrame();
              }, 50);
            }}
            onSeeked={() => {
              drawStaticFrame();
            }}
            onPlay={() => setIsPlaying(true)}
            onPause={() => setIsPlaying(false)}
          />

          {!isLoaded && (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-stone-950/90 z-10 p-6 text-center select-none">
              <div className="w-16 h-16 mb-4 rounded-full border border-amber-500/30 flex items-center justify-center bg-amber-500/5 animate-pulse">
                <span className="text-2xl text-amber-400 font-mono">⚡</span>
              </div>
              <p className="text-xs font-mono text-amber-400/90 tracking-widest mb-1">// BUFFER_EMPTY: WAITING FOR STREAM</p>
              <p className="text-[11px] text-stone-400 font-mono max-w-sm mb-6 leading-relaxed">
                Nessun flusso video attivo o in fase di decodifica. Carica un file MP4 locale o seleziona una sorgente per attivare il Datamosh Lab.
              </p>
              <label className="px-5 py-2.5 bg-amber-500 hover:bg-amber-400 text-stone-950 font-bold text-xs uppercase tracking-wider rounded cursor-pointer transition shadow-lg shadow-amber-500/10 flex items-center gap-2">
                📁 Carica Video MP4 Locale
                <input type="file" accept="video/*" onChange={handleVideoUpload} className="hidden" />
              </label>
            </div>
          )}

          <canvas 
            ref={canvasRef} 
            className={`max-h-[52vh] w-auto object-contain border border-stone-800/80 shadow-2xl rounded mt-6 transition-opacity duration-700 ${isLoaded ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}
          />

          {/* Timeline & Play Controls */}
          <div className="mt-4 w-full flex flex-col gap-2 bg-stone-950/60 p-3 rounded border border-stone-800">
            <div className="flex items-center justify-between text-xs text-stone-400 px-1">
              <span>{currentTime.toFixed(1)}s</span>
              <span>{videoDuration.toFixed(1)}s</span>
            </div>
            <div className="flex items-center justify-center gap-2 flex-wrap">
              <button
                onClick={() => handleJumpTo(0)}
                className="px-2.5 py-1 bg-stone-800 hover:bg-stone-700 text-stone-300 rounded text-[11px] transition"
                title="Vai all'Inizio"
              >
                ⏮ Inizio
              </button>
              <button
                onClick={() => handleSeek(-5)}
                className="px-2.5 py-1 bg-stone-800 hover:bg-stone-700 text-stone-300 rounded text-[11px] transition"
                title="Indietro 5s"
              >
                ⏪ -5s
              </button>
              <button
                onClick={() => {
                  const vid = videoRef.current;
                  if (!vid) return;
                  if (vid.paused) {
                    vid.play();
                  } else {
                    vid.pause();
                  }
                }}
                className="px-5 py-1.5 bg-red-600 hover:bg-red-500 text-white font-bold text-xs uppercase tracking-widest rounded transition shadow-lg"
              >
                {isPlaying ? '⏸ Pausa' : '▶ Play / Mosh'}
              </button>
              <button
                onClick={() => handleSeek(5)}
                className="px-2.5 py-1 bg-stone-800 hover:bg-stone-700 text-stone-300 rounded text-[11px] transition"
                title="Avanti 5s"
              >
                +5s ⏩
              </button>
              <button
                onClick={() => handleJumpTo(videoDuration)}
                className="px-2.5 py-1 bg-stone-800 hover:bg-stone-700 text-stone-300 rounded text-[11px] transition"
                title="Vai alla Fine"
              >
                Fine ⏭
              </button>
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-stone-800/80">
              <label className="px-3 py-1.5 bg-stone-800 hover:bg-stone-700 text-amber-400 text-xs rounded cursor-pointer transition flex items-center gap-1.5 font-semibold">
                📁 Carica Video MP4
                <input type="file" accept="video/*" onChange={handleVideoUpload} className="hidden" />
              </label>
              <span className="text-[10px] text-stone-500">Zero sbattimenti, puro datamosh intuitivo.</span>
            </div>
          </div>

        </div>

        {/* Datamosh Controls Sidebar */}
        <div className="bg-stone-900 border border-stone-800 rounded-lg p-5 flex flex-col gap-5 overflow-y-auto">
          <div className="border-b border-stone-800 pb-3">
            <h3 className="text-xs font-bold tracking-widest text-red-400 uppercase">Parametri Datamosh</h3>
            <p className="text-[11px] text-stone-400 mt-1">Manipolazione flussi e pixel melting in tempo reale.</p>
          </div>

          <div className="flex items-center justify-between">
            <span className="text-xs text-stone-300">Motion Melt (Smear)</span>
            <input 
              type="checkbox" 
              checked={meltMode} 
              onChange={(e) => setMeltMode(e.target.checked)}
              className="accent-red-500"
            />
          </div>

          <div className="flex flex-col gap-2">
            <div className="flex justify-between text-xs text-stone-400">
              <span>Smear Intensity</span>
              <span>{Math.round(smearIntensity * 100)}%</span>
            </div>
            <input 
              type="range" 
              min="0.5" 
              max="0.98" 
              step="0.01" 
              value={smearIntensity}
              onChange={(e) => setSmearIntensity(parseFloat(e.target.value))}
              className="w-full accent-red-500 bg-stone-800 h-1.5 rounded cursor-pointer"
            />
          </div>

          <div className="flex flex-col gap-2">
            <div className="flex justify-between text-xs text-stone-400">
              <span>RGB Time Shift (Glitch)</span>
              <span>{rgbOffset}px</span>
            </div>
            <input 
              type="range" 
              min="0" 
              max="15" 
              step="1" 
              value={rgbOffset}
              onChange={(e) => setRgbOffset(parseInt(e.target.value))}
              className="w-full accent-red-500 bg-stone-800 h-1.5 rounded cursor-pointer"
            />
          </div>

          <div className="mt-auto pt-4 border-t border-stone-800">
            <p className="text-[10px] text-stone-500 leading-relaxed">
              Zer0lab Vol. 1 Video Engine v0.2 • Addio alle complicate interfacce del 2021: qui il datamosh si comanda al volo.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
