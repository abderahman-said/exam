import React, { useState } from 'react';
import { Camera, Upload } from 'lucide-react';
import CameraCapture from './CameraCapture';

// capture بيفتح كاميرا الموبايل. على الكمبيوتر المتصفح بيتجاهلها ويفتح اختيار ملف، فبنفتح كاميرا جوه الصفحة
const opensPhoneCamera = () => window.matchMedia('(pointer: coarse)').matches && !window.matchMedia('(any-pointer: fine)').matches;

/** زرارين: كاميرا، أو صورة من الجهاز. onFiles([File]) */
export default function PhotoButtons({ onFiles, cameraLabel = 'صوّر الورقة', uploadLabel = 'اختار صورة', multiple = false, primary = true }) {
  const [cameraOpen, setCameraOpen] = useState(false);
  const pick = (e) => {
    const files = [...(e.target.files || [])];
    e.target.value = '';
    if (files.length > 0) onFiles(files);
  };
  const cameraClass = `${primary ? 'btn-primary' : 'btn-outline'} btn-lg cursor-pointer focus-within:ring-2 focus-within:ring-brand`;
  const cameraContent = (
    <>
      <Camera className="w-5 h-5" />
      {cameraLabel}
    </>
  );

  return (
    <div className="grid grid-cols-2 gap-3">
      {opensPhoneCamera() ? (
        <label className={cameraClass}>
          {cameraContent}
          <input type="file" accept="image/*" capture="environment" className="sr-only" onChange={pick} />
        </label>
      ) : (
        <button type="button" onClick={() => setCameraOpen(true)} className={cameraClass}>{cameraContent}</button>
      )}
      <label className="btn-outline btn-lg cursor-pointer focus-within:ring-2 focus-within:ring-brand">
        <Upload className="w-5 h-5" />
        {uploadLabel}
        <input type="file" accept="image/*" multiple={multiple} className="sr-only" onChange={pick} />
      </label>
      {cameraOpen && (
        <CameraCapture
          onClose={() => setCameraOpen(false)}
          onPhoto={(file) => {
            setCameraOpen(false);
            onFiles([file]);
          }}
        />
      )}
    </div>
  );
}
