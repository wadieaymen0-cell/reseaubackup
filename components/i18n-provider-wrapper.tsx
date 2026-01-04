'use client';

import { Component, ReactNode } from 'react';
import { I18nProvider } from './i18n-provider';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
}

export class I18nProviderWrapper extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error('[I18nProviderWrapper] Error caught:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      // If i18n fails, just render children without i18n
      return <>{this.props.children}</>;
    }

    try {
      return <I18nProvider>{this.props.children}</I18nProvider>;
    } catch (error) {
      console.error('[I18nProviderWrapper] Error rendering I18nProvider:', error);
      return <>{this.props.children}</>;
    }
  }
}

