'use client';

export default function TestRender() {
  return (
    <div className="min-h-screen bg-gray-900 text-white p-8">
      <h1 className="text-4xl font-bold mb-4">Test Render Page</h1>
      <p>If you can see this, the app is rendering correctly.</p>
      <p className="mt-4">Current time: {new Date().toISOString()}</p>
    </div>
  );
}

