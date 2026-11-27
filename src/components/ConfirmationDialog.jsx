import { useEffect, useId, useRef } from 'react';

export default function ConfirmationDialog({ title, children, confirmLabel, busy, error, danger = false, onCancel, onConfirm }) {
  const dialog = useRef(null);
  const titleId = useId();
  const descriptionId = useId();

  useEffect(() => {
    const element = dialog.current;
    element.showModal();
    return () => element.close();
  }, []);

  return (
    <dialog
      ref={dialog}
      className="modal-content action-confirmation"
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      aria-busy={busy}
      onCancel={event => {
        event.preventDefault();
        if (!busy) onCancel();
      }}
    >
      <div className="modal-header"><h2 id={titleId}>{title}</h2></div>
      <p id={descriptionId}>{children}</p>
      {error && <p className="error-text" role="alert">{error}</p>}
      <div className="modal-footer">
        <button type="button" className="btn btn-secondary" onClick={onCancel} disabled={busy} autoFocus>Quay lại</button>
        <button type="button" className={`btn ${danger ? 'btn-danger' : 'btn-primary'}`} onClick={onConfirm} disabled={busy}>
          {busy ? 'Đang xử lý…' : confirmLabel}
        </button>
      </div>
    </dialog>
  );
}
