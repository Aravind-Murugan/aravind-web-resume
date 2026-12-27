import { useId, useRef, useState } from 'react';
import { assetUrl } from '../../lib/content.js';
import { IMAGE_ACCEPT, IMAGE_TYPES_LABEL, MAX_IMAGE_BYTES, prepareImage } from '../../lib/imageFile.js';
import { blank } from './schemas.js';
import { useUploads } from './uploads.js';

// A small schema-driven form: strings, text areas, image uploads, numbers, switches, selects,
// nested objects and reorderable lists. Keys that the schema does not know about
// are carried through unchanged, so nothing is lost when a file is saved.

let nextId = 1;
const newId = () => `item-${nextId++}`;

function Help({ id, children }) {
  return children ? (
    <div id={id} className="form-text">
      {children}
    </div>
  ) : null;
}

function Scalar({ node, value, onChange }) {
  const id = useId();
  const helpId = `${id}-help`;
  const common = { id, 'aria-describedby': node.help ? helpId : undefined };

  if (node.type === 'boolean') {
    return (
      <div className="form-check form-switch mb-3">
        <input
          {...common}
          className="form-check-input"
          type="checkbox"
          role="switch"
          checked={Boolean(value)}
          onChange={(e) => onChange(e.target.checked)}
        />
        <label className="form-check-label" htmlFor={id}>
          {node.label}
        </label>
        <Help id={helpId}>{node.help}</Help>
      </div>
    );
  }

  let control;
  if (node.type === 'text') {
    control = (
      <textarea
        {...common}
        className="form-control"
        rows={node.rows || 3}
        value={value ?? ''}
        onChange={(e) => onChange(e.target.value)}
      />
    );
  } else if (node.type === 'number') {
    control = (
      <input
        {...common}
        className="form-control"
        type="number"
        value={value ?? 0}
        onChange={(e) => onChange(e.target.value === '' ? 0 : Number(e.target.value))}
      />
    );
  } else if (node.type === 'select') {
    control = (
      <select {...common} className="form-select" value={value ?? node.options[0]} onChange={(e) => onChange(e.target.value)}>
        {node.options.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>
    );
  } else {
    control = (
      <input
        {...common}
        className="form-control"
        type="text"
        value={value ?? ''}
        placeholder={node.placeholder}
        onChange={(e) => onChange(e.target.value)}
      />
    );
  }

  return (
    <div className="mb-3">
      <label className="form-label" htmlFor={id}>
        {node.label}
      </label>
      {control}
      <Help id={helpId}>{node.help}</Help>
    </div>
  );
}

function ImagePreview({ src }) {
  const [broken, setBroken] = useState(false);
  if (!src) return <div className="admin-image-preview admin-image-empty">No image</div>;
  return (
    <div className="admin-image-preview">
      {broken ? (
        <span className="admin-image-empty">Preview not available</span>
      ) : (
        <img src={src} alt="" onError={() => setBroken(true)} />
      )}
    </div>
  );
}

const formatSize = (bytes) => (bytes >= 1024 * 1024 ? `${(bytes / (1024 * 1024)).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`);

// A file upload that only takes images. The picked file is checked here (type, size, content) and kept in
// memory; it is committed to the repository together with the rest of the changes by "Save & deploy".
function ImageField({ node, value, onChange }) {
  const id = useId();
  const helpId = `${id}-help`;
  const errorId = `${id}-error`;
  const { uploads, addUpload } = useUploads();
  const inputRef = useRef(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const current = typeof value === 'string' ? value : '';
  const pending = current ? uploads[current] : undefined;
  const src = pending ? pending.dataUrl : current ? assetUrl(current) : '';

  const onPick = async (event) => {
    const input = event.target;
    const file = input.files?.[0];
    if (!file) return;
    setError('');
    setBusy(true);
    try {
      const result = await prepareImage(file, node.name || 'image');
      if (!result.ok) {
        setError(result.error);
        input.value = '';
        return;
      }
      addUpload(result.upload);
      onChange(result.upload.value);
    } catch (err) {
      setError(`Could not read that file (${err.message}).`);
      input.value = '';
    } finally {
      setBusy(false);
    }
  };

  const remove = () => {
    setError('');
    if (inputRef.current) inputRef.current.value = '';
    onChange('');
  };

  const limit = `${IMAGE_TYPES_LABEL} files only, up to ${MAX_IMAGE_BYTES / (1024 * 1024)} MB.`;

  return (
    <div className="mb-3">
      <label className="form-label" htmlFor={id}>
        {node.label}
      </label>
      <div className="admin-image">
        <ImagePreview key={current || 'none'} src={src} />
        <div className="admin-image-side">
          <input
            ref={inputRef}
            id={id}
            className="form-control"
            type="file"
            accept={IMAGE_ACCEPT}
            aria-describedby={`${helpId}${error ? ` ${errorId}` : ''}`}
            aria-invalid={error ? true : undefined}
            aria-busy={busy}
            disabled={busy}
            onChange={onPick}
          />
          <div className="admin-image-meta">
            {current ? (
              <>
                <code>{current}</code>
                {pending && !pending.saved ? <span className="badge text-bg-warning">not saved yet · {formatSize(pending.size)}</span> : null}
                {pending?.saved ? <span className="badge text-bg-success">saved · live after the deploy</span> : null}
              </>
            ) : (
              <span className="text-muted">No image{node.required ? '' : ' (hidden on the site)'}.</span>
            )}
          </div>
          {current && !node.required ? (
            <button type="button" className="btn btn-sm btn-outline-danger align-self-start" onClick={remove}>
              <i className="bi bi-trash" /> Remove image
            </button>
          ) : null}
        </div>
      </div>
      <Help id={helpId}>{`${node.help ? `${node.help} ` : ''}${limit}`}</Help>
      {error ? (
        <div id={errorId} className="text-danger small mt-1" role="alert">
          {error}
        </div>
      ) : null}
    </div>
  );
}

function ObjectFields({ node, value, onChange }) {
  const current = value && typeof value === 'object' ? value : {};
  return Object.entries(node.fields).map(([key, child]) => (
    <Node key={key} node={child} value={current[key]} onChange={(next) => onChange({ ...current, [key]: next })} />
  ));
}

function ListEditor({ node, value, onChange }) {
  const items = Array.isArray(value) ? value : [];
  // One stable id per row so a row keeps its open/closed state when it is moved.
  // Rows are only added/removed/moved from the handlers below, which update the ids too;
  // when a whole file is reloaded the parent remounts this editor.
  const [ids, setIds] = useState(() => items.map(newId));
  const [open, setOpen] = useState(() => new Set());
  const rowIds = items.map((_, i) => ids[i] ?? `fallback-${i}`);
  const compact = node.item.type !== 'object';

  const commit = (nextItems, nextIds) => {
    setIds(nextIds);
    onChange(nextItems);
  };
  const setItem = (index, next) => onChange(items.map((item, i) => (i === index ? next : item)));
  const add = () => {
    const id = newId();
    setOpen((s) => new Set(s).add(id));
    commit([...items, blank(node.item)], [...rowIds, id]);
  };
  const remove = (index) => {
    commit(
      items.filter((_, i) => i !== index),
      rowIds.filter((_, i) => i !== index),
    );
  };
  const move = (index, delta) => {
    const target = index + delta;
    if (target < 0 || target >= items.length) return;
    const nextItems = [...items];
    const nextIds = [...rowIds];
    [nextItems[index], nextItems[target]] = [nextItems[target], nextItems[index]];
    [nextIds[index], nextIds[target]] = [nextIds[target], nextIds[index]];
    commit(nextItems, nextIds);
  };
  const toggle = (id) =>
    setOpen((s) => {
      const next = new Set(s);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const rowTitle = (item, index) => {
    const label = node.itemLabel ? node.itemLabel(item, index) : '';
    return label || `Item ${index + 1}`;
  };

  return (
    <fieldset className="admin-list mb-4">
      {node.label ? <legend>{node.label}</legend> : null}
      {node.help ? <p className="form-text mt-0">{node.help}</p> : null}

      {items.length === 0 ? <p className="text-muted fst-italic mb-2">Nothing here yet.</p> : null}

      {items.map((item, index) => {
        const id = rowIds[index];
        const isOpen = open.has(id);
        return (
          <div key={id} className={`admin-row${compact ? ' admin-row-compact' : ''}`}>
            <div className="admin-row-head">
              {compact ? null : (
                <button
                  type="button"
                  className="admin-row-title"
                  aria-expanded={isOpen}
                  onClick={() => toggle(id)}
                >
                  <i className={`bi ${isOpen ? 'bi-chevron-down' : 'bi-chevron-right'}`} aria-hidden="true" />{' '}
                  {rowTitle(item, index)}
                </button>
              )}
              <div className="admin-row-tools" role="group" aria-label={`Row ${index + 1} actions`}>
                <button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => move(index, -1)} disabled={index === 0} aria-label="Move up">
                  <i className="bi bi-arrow-up" />
                </button>
                <button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => move(index, 1)} disabled={index === items.length - 1} aria-label="Move down">
                  <i className="bi bi-arrow-down" />
                </button>
                <button type="button" className="btn btn-sm btn-outline-danger" onClick={() => remove(index)} aria-label="Remove">
                  <i className="bi bi-trash" />
                </button>
              </div>
            </div>
            {compact ? (
              <div className="admin-row-body admin-row-body-compact">
                <Node node={{ ...node.item, label: node.item.label || 'Value' }} value={item} onChange={(next) => setItem(index, next)} />
              </div>
            ) : isOpen ? (
              <div className="admin-row-body">
                <Node node={node.item} value={item} onChange={(next) => setItem(index, next)} />
              </div>
            ) : null}
          </div>
        );
      })}

      <button type="button" className="btn btn-sm btn-outline-primary" onClick={add}>
        <i className="bi bi-plus-lg" /> {node.addLabel || 'Add'}
      </button>
    </fieldset>
  );
}

function Node({ node, value, onChange }) {
  if (node.type === 'list') return <ListEditor node={node} value={value} onChange={onChange} />;
  if (node.type === 'image') return <ImageField node={node} value={value} onChange={onChange} />;
  if (node.type === 'object') {
    const body = <ObjectFields node={node} value={value} onChange={onChange} />;
    return node.label ? (
      <fieldset className="admin-group mb-4">
        <legend>{node.label}</legend>
        {body}
      </fieldset>
    ) : (
      body
    );
  }
  return <Scalar node={node} value={value} onChange={onChange} />;
}

export default function FormEditor({ schema, value, onChange }) {
  return <Node node={schema} value={value} onChange={onChange} />;
}
