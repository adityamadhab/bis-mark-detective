'use client'

import { useState } from 'react'
import ImageUploader from './components/ImageUploader'
import UrlChecker from './components/UrlChecker'

export default function Home() {
  const [activeTab, setActiveTab] = useState<'upload' | 'url'>('upload')

  return (
    <div className="space-y-8">
      {/* Intro card */}
      <div className="bg-gray-900 rounded-xl p-6 border border-gray-800">
        <p className="text-gray-300 leading-relaxed">
          Verify if a product&apos;s certification mark is genuine.
        </p>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-gray-800">
        <button
          onClick={() => setActiveTab('upload')}
          className={`px-6 py-3 font-medium transition-colors ${
            activeTab === 'upload'
              ? 'border-b-2 border-blue-600 text-blue-600'
              : 'text-gray-500 hover:text-gray-300'
          }`}
        >
          Upload Image
        </button>
        <button
          onClick={() => setActiveTab('url')}
          className={`px-6 py-3 font-medium transition-colors ${
            activeTab === 'url'
              ? 'border-b-2 border-blue-600 text-blue-600'
              : 'text-gray-500 hover:text-gray-300'
          }`}
        >
          Paste URL
        </button>
      </div>

      {/* Tab content */}
      <div>
        {activeTab === 'upload' ? <ImageUploader /> : <UrlChecker />}
      </div>

      {/* How It Works */}
      <div className="space-y-4">
        <h2 className="text-xl font-bold text-gray-200">How It Works</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-gray-900 rounded-lg p-5 border border-gray-800">
            <div className="text-3xl mb-2">📸</div>
            <h3 className="font-semibold text-gray-200 mb-1">Step 1</h3>
            <p className="text-sm text-gray-400">
              Upload a product photo or paste an image URL
            </p>
          </div>
          <div className="bg-gray-900 rounded-lg p-5 border border-gray-800">
            <div className="text-3xl mb-2">🧠</div>
            <h3 className="font-semibold text-gray-200 mb-1">Step 2</h3>
            <p className="text-sm text-gray-400">
              Our 5-layer engine analyses the certification mark
            </p>
          </div>
          <div className="bg-gray-900 rounded-lg p-5 border border-gray-800">
            <div className="text-3xl mb-2">✅</div>
            <h3 className="font-semibold text-gray-200 mb-1">Step 3</h3>
            <p className="text-sm text-gray-400">
              Get instant verdict — Authentic, Suspicious, or Fake
            </p>
          </div>
        </div>
      </div>

      {/* Supported Marks */}
      <div className="space-y-3">
        <h2 className="text-xl font-bold text-gray-200">Supported Marks</h2>
        <div className="flex flex-wrap gap-2">
          <span className="px-3 py-1 rounded-full bg-blue-900/50 text-blue-300 text-sm font-medium">ISI Mark</span>
          <span className="px-3 py-1 rounded-full bg-amber-900/50 text-amber-300 text-sm font-medium">Hallmark</span>
          <span className="px-3 py-1 rounded-full bg-green-900/50 text-green-300 text-sm font-medium">FSSAI</span>
          <span className="px-3 py-1 rounded-full bg-teal-900/50 text-teal-300 text-sm font-medium">Agmark</span>
          <span className="px-3 py-1 rounded-full bg-purple-900/50 text-purple-300 text-sm font-medium">Woolmark</span>
          <span className="px-3 py-1 rounded-full bg-indigo-900/50 text-indigo-300 text-sm font-medium">BIS CRS Mark</span>
          <span className="px-3 py-1 rounded-full bg-yellow-900/50 text-yellow-300 text-sm font-medium">BIS Precious Metal Hallmark</span>
          <span className="px-3 py-1 rounded-full bg-emerald-900/50 text-emerald-300 text-sm font-medium">BEE Star Label</span>
        </div>
      </div>
    </div>
  )
}
