import { useRef, useState, useCallback } from 'react';
import { UploadCloud, X, FileImage } from 'lucide-react';
import { cn } from '@/lib/utils';

interface ChartUploaderProps {
  onFile: (file: File) => void;
  file: File | null;
  onClear: () => void;
  error?: string;
}

export function ChartUploader({ onFile, file, onClear, error }: ChartUploaderProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const dropped = e.dataTransfer.files[0];
    if (dropped && dropped.type.startsWith('image/')) {
      onFile(dropped);
    }
  }, [onFile]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (f) onFile(f);
    e.target.value = '';
  };

  const formatBytes = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  if (file) {
    const preview = URL.createObjectURL(file);
    return (
      <div className="relative rounded-lg border border-border overflow-hidden bg-card">
        <img
          src={preview}
          alt="Uploaded chart"
          className="w-full h-48 object-contain bg-black/40"
          onLoad={() => URL.revokeObjectURL(preview)}
          data-testid="chart-preview-img"
        />
        <div className="flex items-center justify-between px-3 py-2 border-t border-border bg-card">
          <div className="flex items-center gap-2 min-w-0">
            <FileImage className="w-4 h-4 text-primary flex-shrink-0" />
            <span className="text-sm text-foreground truncate">{file.name}</span>
            <span className="text-xs text-muted-foreground flex-shrink-0">{formatBytes(file.size)}</span>
          </div>
          <button
            onClick={onClear}
            data-testid="clear-upload"
            className="ml-2 flex-shrink-0 text-muted-foreground hover:text-foreground transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        {error && (
          <div className="px-3 py-2 bg-destructive/10 border-t border-destructive/30 text-sm text-destructive">
            {error}
          </div>
        )}
      </div>
    );
  }

  return (
    <div>
      <div
        className={cn(
          'relative border-2 border-dashed rounded-lg flex flex-col items-center justify-center py-12 px-6 cursor-pointer transition-all duration-200 group',
          dragging
            ? 'border-primary bg-primary/5'
            : 'border-border hover:border-primary/50 hover:bg-muted/30 bg-card'
        )}
        onDragOver={e => { e.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        onClick={() => inputRef.current?.click()}
        data-testid="chart-upload-zone"
      >
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={handleChange}
          data-testid="chart-file-input"
        />
        <div className={cn(
          'flex items-center justify-center w-14 h-14 rounded-full border mb-4 transition-all duration-200',
          dragging ? 'bg-primary/15 border-primary/40' : 'bg-muted border-border group-hover:border-primary/30 group-hover:bg-primary/5'
        )}>
          <UploadCloud className={cn('w-6 h-6 transition-colors', dragging ? 'text-primary' : 'text-muted-foreground group-hover:text-primary/70')} />
        </div>
        <p className="text-sm font-medium text-foreground mb-1">
          {dragging ? 'Drop your chart here' : 'Upload chart screenshot'}
        </p>
        <p className="text-xs text-muted-foreground text-center">
          Drag and drop or click to browse
        </p>
        <p className="text-xs text-muted-foreground mt-1">
          Supports PNG, JPG, WEBP from TradingView, MT4, MT5
        </p>
      </div>
      {error && (
        <div className="mt-2 px-3 py-2 rounded-md bg-destructive/10 border border-destructive/30 text-sm text-destructive">
          {error}
        </div>
      )}
    </div>
  );
}
