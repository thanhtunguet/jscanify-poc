import { useEffect, useRef, useState } from 'react'
import { Camera, Check, Download, FileImage, FileText, RotateCcw, ScanLine, ShieldCheck, Sparkles, Upload, X } from 'lucide-react'
import { jsPDF } from 'jspdf'
import jscanify from 'jscanify/client'
import './App.css'

type Mode = 'camera' | 'preview'

declare global {
  interface Window {
    cv?: { onRuntimeInitialized?: () => void; Mat?: unknown }
  }
}

function ensureOpenCv(): Promise<void> {
  if (window.cv?.Mat) return Promise.resolve()
  return new Promise((resolve, reject) => {
    const timeout = window.setTimeout(() => reject(new Error('OpenCV.js tải quá lâu. Hãy thử tải lại trang.')), 30000)
    const checkReady = () => {
      if (window.cv?.Mat) {
        window.clearTimeout(timeout)
        resolve()
      } else {
        window.setTimeout(checkReady, 100)
      }
    }
    const existing = document.querySelector<HTMLScriptElement>('script[data-opencv]')
    if (!existing) {
      const script = document.createElement('script')
      script.src = 'https://cdn.jsdelivr.net/npm/@techstark/opencv-js@4.10.0-release.1/dist/opencv.js'
      script.async = true
      script.dataset.opencv = 'true'
      script.onerror = () => {
        window.clearTimeout(timeout)
        reject(new Error('Không tải được OpenCV.js. Kiểm tra kết nối mạng rồi thử lại.'))
      }
      document.head.appendChild(script)
    }
    if (window.cv) window.cv.onRuntimeInitialized = checkReady
    checkReady()
  })
}

function App() {
  const videoRef = useRef<HTMLVideoElement>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const [mode, setMode] = useState<Mode>('camera')
  const [image, setImage] = useState<string | null>(null)
  const [corrected, setCorrected] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [cameraError, setCameraError] = useState('')
  const [cameraOn, setCameraOn] = useState(false)
  const [toast, setToast] = useState('')

  useEffect(() => () => streamRef.current?.getTracks().forEach((track) => track.stop()), [])

  const startCamera = async () => {
    setCameraError('')
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false })
      streamRef.current = stream
      if (videoRef.current) {
        videoRef.current.srcObject = stream
        await videoRef.current.play()
      }
      setCameraOn(true)
    } catch {
      setCameraError('Không thể mở camera. Hãy cấp quyền truy cập camera hoặc tải ảnh lên để tiếp tục.')
    }
  }

  const stopCamera = () => {
    streamRef.current?.getTracks().forEach((track) => track.stop())
    streamRef.current = null
    setCameraOn(false)
  }

  const processImage = async (source: string) => {
    setBusy(true)
    setCorrected(null)
    try {
      const img = new Image()
      img.src = source
      await new Promise<void>((resolve, reject) => { img.onload = () => resolve(); img.onerror = () => reject(new Error('Không đọc được ảnh.')) })
      await ensureOpenCv()
      const scanner = new jscanify()
      const landscape = img.naturalWidth > img.naturalHeight
      const result = scanner.extractPaper(img, landscape ? 1200 : 850, landscape ? 850 : 1200)
      if (!result) throw new Error('Chưa tìm thấy viền tài liệu. Hãy thử ảnh rõ nét hơn, có đủ 4 cạnh và nền tương phản.')
      setCorrected(result.toDataURL('image/jpeg', 0.96))
    } catch (error) {
      setToast(error instanceof Error ? error.message : 'Không thể quét ảnh này.')
      window.setTimeout(() => setToast(''), 6000)
    } finally {
      setBusy(false)
    }
  }

  const capture = () => {
    const video = videoRef.current
    if (!video || !video.videoWidth) return
    const canvas = document.createElement('canvas')
    canvas.width = video.videoWidth
    canvas.height = video.videoHeight
    canvas.getContext('2d')?.drawImage(video, 0, 0)
    const captured = canvas.toDataURL('image/jpeg', 0.94)
    setImage(captured)
    setMode('preview')
    stopCamera()
    void processImage(captured)
  }

  const loadFile = (file?: File) => {
    if (!file || !file.type.startsWith('image/')) return
    const reader = new FileReader()
    reader.onload = () => {
      const uploaded = reader.result as string
      setImage(uploaded)
      setMode('preview')
      stopCamera()
      void processImage(uploaded)
    }
    reader.readAsDataURL(file)
  }

  const exportPdf = () => {
    const source = corrected
    if (!source) return
    const img = new Image()
    img.src = source
    img.onload = () => {
      const landscape = img.naturalWidth > img.naturalHeight
      const page = new jsPDF({ orientation: landscape ? 'landscape' : 'portrait', unit: 'px', format: 'a4' })
      const pageW = page.internal.pageSize.getWidth()
      const pageH = page.internal.pageSize.getHeight()
      const scale = Math.min(pageW / img.naturalWidth, pageH / img.naturalHeight)
      const w = img.naturalWidth * scale
      const h = img.naturalHeight * scale
      page.addImage(source, 'JPEG', (pageW - w) / 2, (pageH - h) / 2, w, h)
      page.save('paper-scan.pdf')
    }
  }

  const reset = () => { setImage(null); setCorrected(null); setMode('camera') }

  return (
    <main className="app-shell">
      <header className="topbar">
        <a className="brand" href="#"><span className="brand-mark"><ScanLine size={19} /></span><span>paper<span className="brand-accent">scan</span></span></a>
        <div className="topbar-right"><span className="local-badge"><ShieldCheck size={14} /> Xử lý ngay trên thiết bị</span><span className="top-divider" /><a className="github-link" href="https://github.com/puffinsoft/jscanify" target="_blank" rel="noreferrer">Powered by jscanify <span>↗</span></a></div>
      </header>
      <section className="workspace">
        <div className="intro"><div className="eyebrow"><span className="eyebrow-dot" /> DOCUMENT SCANNER <span className="eyebrow-sep">/</span> BẢN THỬ NGHIỆM</div><h1>Scan tài liệu,<br /><span>gọn gàng hơn.</span></h1><p>Chụp hoặc tải lên tài liệu. Tự động chỉnh phối cảnh và xuất thành PDF — tất cả ngay trên trình duyệt.</p></div>
        <div className="scanner-card">
          <div className="card-top"><div className="step-label"><span className="step-number">{mode === 'camera' ? '01' : '02'}</span><span>{mode === 'camera' ? 'CHỤP TÀI LIỆU' : 'XEM TRƯỚC & XỬ LÝ'}</span></div><span className="format-pill"><span /> {mode === 'camera' ? 'SẴN SÀNG' : busy ? 'ĐANG QUÉT' : corrected ? 'ĐÃ QUÉT' : 'CẦN QUÉT LẠI'}</span></div>
          <div className={`viewfinder ${mode === 'preview' ? 'has-image' : ''}`}>
            {mode === 'camera' ? <>
              {cameraOn && <video ref={videoRef} className="camera-video" autoPlay playsInline muted />}
              <div className="corner corner-tl" /><div className="corner corner-tr" /><div className="corner corner-bl" /><div className="corner corner-br" />
              {cameraOn ? <div className="camera-hint live-hint"><span className="live-dot" /> CAMERA ĐANG HOẠT ĐỘNG</div> : <div className="camera-empty"><div className="camera-icon-wrap"><Camera size={25} strokeWidth={1.5} /></div><div className="empty-title">Sẵn sàng quét tài liệu?</div><div className="empty-sub">Đặt giấy trên mặt phẳng, nền tương phản để có kết quả tốt nhất.</div></div>}
              {cameraError && <div className="camera-error"><X size={15} />{cameraError}</div>}
              <div className="frame-guide">{cameraOn && <span className="guide-corner guide-a" />} {cameraOn && <span className="guide-corner guide-b" />}</div>
            </> : image && <div className="image-stage"><img src={corrected || image} alt={corrected ? 'Bản xem trước tài liệu đã chỉnh phối cảnh' : 'Ảnh gốc — đang chờ kết quả quét'} />{corrected && <div className="result-tag"><Check size={13} /> ĐÃ CHỈNH PHỐI CẢNH</div>}{busy && <div className="scan-overlay"><span className="spinner" /> Đang dò viền &amp; chỉnh phối cảnh…</div>}</div>}
          </div>
          <div className="card-actions">{mode === 'camera' ? <><button className={`button-primary ${cameraOn ? 'capture-button' : ''}`} onClick={cameraOn ? capture : startCamera}>{cameraOn ? <><span className="shutter" /> Chụp ảnh</> : <><Camera size={17} /> Bật camera</>}</button><span className="or-label">hoặc</span><label className="button-secondary"><Upload size={16} /> Tải ảnh lên<input type="file" accept="image/*" onChange={(e) => loadFile(e.target.files?.[0])} /></label></> : <><button className="button-primary" onClick={() => image && void processImage(image)} disabled={busy}>{busy ? <span className="spinner" /> : corrected ? <Check size={16} /> : <Sparkles size={16} />}{busy ? 'Đang quét tài liệu…' : corrected ? 'Quét lại' : 'Thử quét lại'}</button><button className="button-secondary" onClick={exportPdf} disabled={!corrected || busy}><FileText size={16} /> Xuất PDF đã quét <Download size={14} /></button><button className="icon-button" onClick={reset} aria-label="Chụp lại"><RotateCcw size={16} /></button></>}</div>
          <div className="card-foot"><span><span className="foot-check"><Check size={10} /></span> {corrected ? 'PDF sẽ dùng ảnh đã chỉnh phối cảnh' : 'PDF chỉ khả dụng sau khi quét thành công'}</span><span className="foot-right"><FileImage size={13} /> JPG, PNG · PDF A4</span></div>
        </div>
        <div className="tips"><div className="tip-icon"><Sparkles size={15} /></div><div><strong>Mẹo để scan đẹp hơn</strong><span>Đặt giấy trên nền tối, đủ sáng và chụp trọn 4 góc tài liệu.</span></div></div>
      </section>
      <footer className="footer"><span>paper<span className="brand-accent">scan</span> <span className="footer-copy">— PoC document scanner</span></span><span>Built with <a href="https://github.com/puffinsoft/jscanify" target="_blank" rel="noreferrer">jscanify</a> &amp; OpenCV.js</span></footer>
      {toast && <div className="toast"><Sparkles size={15} /> {toast}</div>}
    </main>
  )
}

export default App
