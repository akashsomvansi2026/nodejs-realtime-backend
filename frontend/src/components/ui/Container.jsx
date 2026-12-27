export function Container({ children, className = '', as: Component = 'div' }) {
  return <Component className={`ui-container ${className}`.trim()}>{children}</Component>;
}
