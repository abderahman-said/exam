import React, { useEffect, useRef, useState } from 'react';
import { Camera } from 'lucide-react';
import Modal, { ModalHeader } from './Modal';

const PROBLEMS = {
  NotAllowedError: 'المتصفح مانع الكاميرا. دوس على علامة القفل جنب عنوان الموقع، واسمح بالكاميرا، وجرّب تاني.',
  NotFoundError: 'مفيش كاميرا على الجهاز ده. افتح الصفحة من موبايلك، أو ارفع صورة الورقة.',
  NotReadableError: 'الكاميرا شغالة في برنامج تاني. اقفله وجرّب تاني.',
};

/** كاميرا جوه الصفحة للكمبيوتر. الموبايل بيفتح كاميرته هو لأن صورتها أوضح. onPhoto(File) */
export default function CameraCapture({ onPhoto, onClose }) {
  const video = useRef(null);
  const [attempt, setAttempt] = useState(0);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let stream;
    let closed = false;
    const open = async () => {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error('unsupported');
      stream = await navigator.mediaDevices.getUserMedia({
        audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 3840 }, height: { ideal: 2160 } }
      });
      // قفل النافذة قبل ما المتصفح يرد
      if (closed) stream.getTracks().forEach((track) => track.stop());
      else video.current.srcObject = stream;
    };
    open().catch((err) => {
      if (!closed) setError(PROBLEMS[err.name] || 'الكاميرا مااشتغلتش. ارفع صورة الورقة بدلها.');
    });
    return () => {
      closed = true;
      stream?.getTracks().forEach((track) => track.stop());
    };
  }, [attempt]);

  const retry = () => {
    setError('');
    setReady(false);
    setAttempt((n) => n + 1);
  };

  const shoot = () => {
    const { videoWidth, videoHeight } = video.current;
    const canvas = document.createElement('canvas');
    canvas.width = videoWidth;
    canvas.height = videoHeight;
    canvas.getContext('2d').drawImage(video.current, 0, 0);
    canvas.toBlob((blob) => {
      if (blob) onPhoto(new File([blob], 'camera.jpg', { type: 'image/jpeg' }));
      else setError('الصورة مااتاخدتش. جرّب تاني.');
    }, 'image/jpeg', 0.92);
  };

  return (
    <Modal onClose={onClose} label="تصوير الورقة" className="sm:max-w-3xl space-y-4">
      <ModalHeader title="صوّر الورقة" description="خلّي الورقة كلها جوه الإطار، والكلام واضح." onClose={onClose} />
      {error ? (
        <div className="space-y-3">
          <p role="alert" className="note note-pen">{error}</p>
          <button type="button" onClick={retry} className="btn-outline w-full">جرّب تاني</button>
        </div>
      ) : (
        <>
          <div className="relative overflow-hidden rounded-lg bg-ink aspect-[4/3]">
            <video ref={video} autoPlay playsInline muted onLoadedMetadata={() => setReady(true)} className="h-full w-full object-contain" />
            {!ready && <p role="status" className="absolute inset-0 grid place-items-center p-4 text-center text-sm text-white">الكاميرا بتفتح. لو المتصفح سألك، اسمح بالكاميرا.</p>}
          </div>
          <button type="button" disabled={!ready} onClick={shoot} className="btn-primary btn-lg w-full">
            <Camera className="w-5 h-5" />
            خد الصورة
          </button>
        </>
      )}
    </Modal>
  );
}
