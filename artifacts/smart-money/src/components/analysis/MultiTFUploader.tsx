import { useRef, useCallback } from 'react';
import { UploadCloud, X, CheckCircle2, FileImage } from 'lucide-react';
import { cn } from '@/lib/utils';

export type TFFiles = {
  h1: File | null;
  m15: File | null;
  m5: File | null;
  m1: File | null;
};

interface SlotProps {
  label: string;
  sublabel: string;
  file: File | null;
  onFile: (f: File) => void;
  onClear: () => void;
}

function TFSlot({ label, sublabel, file, onFile, onClear }: SlotProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      const dropped = e.dataTransfer.files[0];
      if (dropped && dropped.type.startsWith('image/')) onFile(dropped);
    },
    [onFile],
  );

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (f) onFile(f);
    e.target.value = '';
  };

  if (file) {
    const preview = URL.createObjectURL(file);
    return (
      <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/5 overflow-hidden">
        <div className="relative">
          <img
            src={preview}
            alt={`${label} chart`}
            className="w-full h-28 sm:h-32 object-contain bg-black/40"
            onLoad={() => URL.revokeObjectURL(preview)}
          />
          <button
            onClick={onClear}
            className="absolute top-1.5 right-1.5 p-1 rounded-full bg-black/60 text-white hover:bg-black/80 transition-colors"
          >
            <X className="w-3 h-3" />
          </button>
          <div className="absolute top-1.5 left-1.5 bg-emerald-500/90 rounded px-1.5 py-0.5 text-[10px] font-bold text-white">
            {label}
          </div>
        </div>
        <div className="px-2.5 py-2 flex items-center gap-2">
          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 flex-shrink-0" />
          <span className="text-xs text-emerald-400 font-medium truncate">{file.name}</span>
        </div>
      </div>
    );
  }

  return (
    <div
      className={cn(
        'rounded-lg border-2 border-dashed flex flex-col items-center justify-center gap-2 py-5 px-3',
        'cursor-pointer transition-all duration-200',
        'border-border hover:border-primary/40 hover:bg-muted/20 bg-card',
      )}
      onClick={() => inputRef.current?.click()}
      onDragOver={e => e.preventDefault()}
      onDrop={handleDrop}
    >
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleChange}
      />
      <div className="flex items-center justify-center w-9 h-9 rounded-full bg-muted border border-border">
        <UploadCloud className="w-4 h-4 text-muted-foreground" />
      </div>
      <div className="text-center">
        <div className="text-sm font-bold text-foreground font-mono">{label}</div>
        <div className="text-[10px] text-muted-foreground mt-0.5">{sublabel}</div>
      </div>
      <div className="text-[10px] text-muted-foreground/60 text-center leading-tight">
        Tap to upload
      </div>
    </div>
  );
}

interface MultiTFUploaderProps {
  files: TFFiles;
  onChange: (files: TFFiles) => void;
}

const TF_CONFIG = [
  { key: 'h1' as const,  label: 'H1',  sublabel: 'Structure' },
  { key: 'm15' as const, label: 'M15', sublabel: 'Setup' },
  { key: 'm5' as const,  label: 'M5',  sublabel: 'Confirmation' },
  { key: 'm1' as const,  label: 'M1',  sublabel: 'Entry' },
];

export function MultiTFUploader({ files, onChange }: MultiTFUploaderProps) {
  const uploaded = TF_CONFIG.filter(t => files[t.key] !== null).length;
  const allUploaded = uploaded === 4;

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
          Screenshot Upload
        </label>
        <span className={cn(
          'text-xs font-mono font-semibold px-2 py-0.5 rounded',
          allUploaded
            ? 'bg-emerald-500/15 text-emerald-400'
            : 'bg-muted text-muted-foreground',
        )}>
          {uploaded} / 4 uploaded
        </span>
      </div>

      <div className="grid grid-cols-2 gap-2 sm:gap-3">
        {TF_CONFIG.map(({ key, label, sublabel }) => (
          <TFSlot
            key={key}
            label={label}
            sublabel={sublabel}
            file={files[key]}
            onFile={f => onChange({ ...files, [key]: f })}
            onClear={() => onChange({ ...files, [key]: null })}
          />
        ))}
      </div>

      {!allUploaded && (
        <div className="text-xs text-muted-foreground text-center">
          Upload all 4 timeframe screenshots to enable analysis
        </div>
      )}

      {/* Upload progress bar */}
      <div className="flex gap-1">
        {TF_CONFIG.map(({ key, label }) => (
          <div key={key} className="flex-1 flex flex-col items-center gap-1">
            <div className={cn(
              'w-full h-1 rounded-full transition-all duration-300',
              files[key] ? 'bg-emerald-500' : 'bg-border',
            )} />
            <span className={cn(
              'text-[9px] font-mono font-semibold',
              files[key] ? 'text-emerald-400' : 'text-muted-foreground/50',
            )}>{label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
