import './globals.css';

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html id="minimal-html" lang="en" className="minimal-layout-html">
      <body id="minimal-body" className="minimal-layout-body">
        <div id="minimal-app-container" className="minimal-app-container">
          {children}
        </div>
      </body>
    </html>
  );
}

