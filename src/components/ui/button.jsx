import "./controls.css";

export function Button({
  children,
  className = "",
  variant = "primary",
  ...props
}) {
  return (
    <button
      className={`ui-button ${variant} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}