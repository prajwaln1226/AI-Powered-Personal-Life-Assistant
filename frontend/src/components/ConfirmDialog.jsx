import Modal from "./Modal.jsx";

/** In-app confirmation (used instead of window.confirm, which some hosts block). */
export default function ConfirmDialog({ title, message, confirmLabel, danger = true, onConfirm, onCancel }) {
  return (
    <Modal title={title} onClose={onCancel}
      footer={(
        <>
          <button className="btn btn-ghost" onClick={onCancel}>Cancel</button>
          <button className={`btn ${danger ? "btn-danger" : "btn-primary"}`} onClick={onConfirm}>{confirmLabel}</button>
        </>
      )}>
      <p style={{ color: "var(--ink-2)" }}>{message}</p>
    </Modal>
  );
}
