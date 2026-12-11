import { Component, type ReactNode } from 'react'

export class StageGuard extends Component<{ message: string; children: ReactNode }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  render() {
    if (this.state.failed) return <p className="message">{this.props.message}</p>
    return this.props.children
  }
}
