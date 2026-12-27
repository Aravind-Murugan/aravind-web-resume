import { useId, useState } from 'react';
import { blank } from './schemas.js';

// A small schema-driven form: strings, text areas, numbers, switches, selects,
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
