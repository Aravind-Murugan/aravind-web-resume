import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import MermaidDiagram from './MermaidDiagram.jsx';

const REMARK_PLUGINS = [remarkGfm];

const components = {
  // Links to other sites open in a new tab and cannot reach back into this window.
  a({ node, href, children, ...props }) {
    const external = /^https?:\/\//i.test(href || '');
    return (
      <a href={href} {...props} {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>
        {children}
      </a>
    );
  },
  // A fenced block tagged `mermaid` is drawn as a diagram; every other block stays as code.
  pre({ node, children, ...props }) {
    const code = node?.children?.[0];
    const classes = code?.properties?.className;
    if (code?.tagName === 'code' && Array.isArray(classes) && classes.includes('language-mermaid')) {
      const source = (code.children || []).map((child) => child.value || '').join('');
      return <MermaidDiagram chart={source} />;
    }
    return <pre {...props}>{children}</pre>;
  },
  table({ node, children, ...props }) {
    return (
      <div className="table-responsive">
        <table className="table table-bordered" {...props}>
          {children}
        </table>
      </div>
    );
  },
};

/**
 * Renders Markdown with GitHub-flavoured extras. `skipHtml` drops any raw HTML in the
 * source, so a post can never inject markup or scripts into the page.
 */
export default function Markdown({ children }) {
  return (
    <div className="markdown-body">
      <ReactMarkdown remarkPlugins={REMARK_PLUGINS} skipHtml components={components}>
        {children || ''}
      </ReactMarkdown>
    </div>
  );
}
