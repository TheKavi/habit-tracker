import { useRef, useState } from 'react';
import { Copy, Download, FileUp, LogOut, RotateCcw, Trash2, Upload, User } from 'lucide-react';
import { importLoopFile } from '../utils/loopImport';
import { HabitStore } from '../utils/storage';

interface DataViewProps {
  username: string;
  onLogout: () => void;
  store: HabitStore;
  onReplaceStore: (next: HabitStore) => void;
}

export function DataView({ username, onLogout, store, onReplaceStore }: DataViewProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [backupText, setBackupText] = useState('');
  const [backupMsg, setBackupMsg] = useState<{ text: string; isError?: boolean } | null>(null);
  const [loopMsg, setLoopMsg] = useState<{ text: string; isError?: boolean } | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    const outcome = await importLoopFile(file, store);
    if (outcome.result) {
      onReplaceStore(outcome.result.store);
    }
    setLoopMsg({ text: outcome.message, isError: outcome.isError });
  };

  const handleExportCopy = async () => {
    const json = JSON.stringify(store);
    setBackupText(json);
    try {
      await navigator.clipboard.writeText(json);
      setBackupMsg({ text: 'Backup copied to clipboard.' });
    } catch {
      setBackupMsg({ text: 'Backup shown above. Select and copy it manually.' });
    }
  };

  const handleDownloadJson = () => {
    const json = JSON.stringify(store, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'habit-tracker-2026-backup.json';
    a.click();
    URL.revokeObjectURL(url);
    setBackupMsg({ text: 'Downloaded habit-tracker-2026-backup.json.' });
  };

  const handleRestore = () => {
    try {
      const parsed = JSON.parse(backupText);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        onReplaceStore(parsed as HabitStore);
        setBackupMsg({ text: 'Backup restored. Open Weeks or Months to view your data.' });
      } else {
        setBackupMsg({ text: 'That text is not a valid backup object.', isError: true });
      }
    } catch {
      setBackupMsg({
        text: 'Invalid JSON. Paste the full backup text and try again.',
        isError: true,
      });
    }
  };

  const handleClear = () => {
    if (window.confirm('Clear all 2026 habit data stored in this browser?')) {
      onReplaceStore({});
      setBackupText('');
      setBackupMsg({ text: 'All local data cleared.' });
    }
  };

  return (
    <section aria-label="Data Import and Backup" className="data-grid">
      <div className="panel-card" style={{ gridColumn: '1 / -1' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <User size={20} style={{ color: 'var(--acc)' }} />
            <div>
              <div style={{ fontWeight: 800, fontSize: 16 }}>{username}</div>
              <div style={{ fontSize: 12, color: 'var(--dim)' }}>
                Signed in · your habits are saved under this account
              </div>
            </div>
          </div>
          <button type="button" className="btn" onClick={onLogout}>
            <LogOut size={15} /> Log out
          </button>
        </div>
      </div>

      <div className="panel-card">
        <h2>
          <Upload size={18} /> Import from Loop Habit Tracker
        </h2>
        <p className="note" style={{ margin: 0 }}>
          In Loop, export your data as CSV and select the downloaded <code>.zip</code> or{' '}
          <code>Checkmarks.csv</code>. It fills weekly counts for every habit except YouTube (which
          stays manual). Safe to re-import anytime.
        </p>

        <div
          className={`dropzone ${isDragging ? 'drag' : ''}`}
          onClick={() => fileInputRef.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragging(false);
            handleFile(e.dataTransfer.files[0]);
          }}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') fileInputRef.current?.click();
          }}
        >
          <FileUp size={24} style={{ marginBottom: 6, color: 'var(--acc)' }} />
          <div style={{ fontWeight: 600 }}>Choose or drop Loop export (.zip or .csv)</div>
          <div style={{ fontSize: 12, color: 'var(--dim)', marginTop: 2 }}>
            Processed 100% locally in your browser
          </div>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept=".zip,.csv,text/csv,application/zip"
          hidden
          onChange={(e) => {
            handleFile(e.target.files?.[0]);
            e.target.value = '';
          }}
        />

        {loopMsg && (
          <div className={`status-msg ${loopMsg.isError ? 'error' : ''}`} role="status">
            {loopMsg.text}
          </div>
        )}
      </div>

      <div className="panel-card">
        <h2>
          <Download size={18} /> Backup &amp; Restore
        </h2>
        <p className="note" style={{ margin: 0 }}>
          Your numbers are saved automatically in this browser (<code>localStorage</code> key{' '}
          <code>h26</code>). Export a backup regularly or restore one from another device.
        </p>

        <textarea
          value={backupText}
          onChange={(e) => setBackupText(e.target.value)}
          placeholder="Click 'Show & Copy' to generate your JSON backup, or paste a saved backup here to restore..."
          aria-label="Backup JSON data"
          spellCheck={false}
        />

        <div className="btn-row">
          <button className="btn btn-primary" onClick={handleExportCopy}>
            <Copy size={15} /> Show &amp; Copy
          </button>
          <button className="btn" onClick={handleDownloadJson}>
            <Download size={15} /> Download .json
          </button>
          <button className="btn" onClick={handleRestore}>
            <RotateCcw size={15} /> Restore
          </button>
          <button className="btn btn-danger" onClick={handleClear}>
            <Trash2 size={15} /> Clear All
          </button>
        </div>

        {backupMsg && (
          <div className={`status-msg ${backupMsg.isError ? 'error' : ''}`} role="status">
            {backupMsg.text}
          </div>
        )}
      </div>
    </section>
  );
}
