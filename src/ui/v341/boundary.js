// Ported verbatim from the DispatchSim 3.4.1 single-file build (hand-written there, not in source).
// Phase 0: behaviour frozen as shipped. Do not refactor here; 4.0 replaces these in later phases.
export class DSBoundary extends React.Component {
  constructor(p) {
    super(p);
    this.state = { error: null };
  }
  static getDerivedStateFromError(error) {
    return { error };
  }
  componentDidCatch(error) {
    console.error(error);
  }
  render() {
    return this.state.error ? React.createElement("section", { className: "card", style: { padding: 20 } }, React.createElement("h2", null, "\u041F\u043E\u043C\u0438\u043B\u043A\u0430 \u0440\u043E\u0437\u0434\u0456\u043B\u0443 / Page error"), React.createElement("p", null, String(this.state.error.message)), React.createElement("button", { className: "btn", onClick: () => this.setState({ error: null }) }, "Retry")) : this.props.children;
  }
}
