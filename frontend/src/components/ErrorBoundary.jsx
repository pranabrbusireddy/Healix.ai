import { Component } from 'react';

/**
 * Error Boundary Component
 * Catches React rendering errors and displays a fallback UI
 */
class ErrorBoundary extends Component {
    constructor(props) {
        super(props);
        this.state = { hasError: false, error: null };
    }

    static getDerivedStateFromError(error) {
        return { hasError: true, error };
    }

    componentDidCatch(error, errorInfo) {
        console.error('React Error:', error);
        console.error('Error Info:', errorInfo);
    }

    handleReload = () => {
        window.location.reload();
    };

    render() {
        if (this.state.hasError) {
            return (
                <div style={{
                    minHeight: '100vh',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    background: '#000000',
                    color: '#ffffff',
                    padding: '20px',
                    textAlign: 'center'
                }}>
                    <h1 style={{ fontSize: '2rem', marginBottom: '1rem', color: '#06b6d4' }}>
                        Something went wrong
                    </h1>
                    <p style={{ color: '#a1a1aa', marginBottom: '2rem', maxWidth: '400px' }}>
                        The application encountered an error. Please try refreshing the page.
                    </p>
                    <button
                        onClick={this.handleReload}
                        style={{
                            padding: '12px 24px',
                            background: '#06b6d4',
                            color: '#000000',
                            border: 'none',
                            borderRadius: '8px',
                            fontSize: '1rem',
                            fontWeight: '500',
                            cursor: 'pointer'
                        }}
                    >
                        Refresh Page
                    </button>
                    {process.env.NODE_ENV === 'development' && this.state.error && (
                        <pre style={{
                            marginTop: '2rem',
                            padding: '1rem',
                            background: '#18181b',
                            borderRadius: '8px',
                            fontSize: '0.75rem',
                            color: '#ef4444',
                            maxWidth: '600px',
                            overflow: 'auto',
                            textAlign: 'left'
                        }}>
                            {this.state.error.toString()}
                        </pre>
                    )}
                </div>
            );
        }

        return this.props.children;
    }
}

export default ErrorBoundary;
