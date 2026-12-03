import { SITE_CONFIG } from '../config/site.js';

/**
 * Builds a structured, professional WhatsApp message from form data.
 * Omits empty optional fields to keep the message clean and concise.
 */
export function buildWhatsAppMessage(formData) {
  const parts = [];

  // Greeting
  parts.push(SITE_CONFIG.whatsapp.defaultGreeting);
  parts.push(''); // Blank line

  // Core Project Brief (Required fields)
  parts.push('📋 *NEW PROJECT ENQUIRY*');
  parts.push('*STACK & AUTOMATION*');
  parts.push(`• *Service:* ${formData.service || 'Not specified'}`);
  parts.push(`• *Project Summary:* ${formData.summary || 'N/A'}`);
  parts.push('');

  parts.push('*Detailed Requirements:*');
  parts.push(formData.requirements || 'N/A');
  parts.push('');

  // Additional details (only if non-empty)
  const metaParts = [];
  if (formData.name && formData.name.trim()) {
    metaParts.push(`• *Name:* ${formData.name.trim()}`);
  }
  if (formData.business && formData.business.trim()) {
    metaParts.push(`• *Business / Brand:* ${formData.business.trim()}`);
  }
  if (formData.email && formData.email.trim()) {
    metaParts.push(`• *Email:* ${formData.email.trim()}`);
  }
  if (formData.whatsapp && formData.whatsapp.trim()) {
    metaParts.push(`• *WhatsApp:* ${formData.whatsapp.trim()}`);
  }
  if (formData.country && formData.country.trim()) {
    metaParts.push(`• *Country / Location:* ${formData.country.trim()}`);
  }
  if (formData.budget && formData.budget.trim()) {
    metaParts.push(`• *Estimated Budget:* ${formData.budget.trim()}`);
  }
  if (formData.timeline && formData.timeline.trim()) {
    metaParts.push(`• *Target Timeline:* ${formData.timeline.trim()}`);
  }
  if (formData.referenceUrl && formData.referenceUrl.trim()) {
    metaParts.push(`• *Reference / Website:* ${formData.referenceUrl.trim()}`);
  }
  const attribution = formData.attribution || {};
  const attributionParts = [
    ['Source', attribution.utm_source],
    ['Campaign', attribution.utm_campaign],
    ['Medium', attribution.utm_medium],
    ['Content', attribution.utm_content],
    ['Term', attribution.utm_term],
    ['Google Click ID', attribution.gclid],
    ['Meta Click ID', attribution.fbclid]
  ].filter(([, value]) => value && value.trim());
  if (attributionParts.length) {
    metaParts.push(...attributionParts.map(([label, value]) => `• *Campaign ${label}:* ${value.trim()}`));
  }

  if (metaParts.length > 0) {
    parts.push('*Contact & Project Context:*');
    parts.push(...metaParts);
    parts.push('');
  }

  parts.push('— Sent via stack-automation.theharshbajpaii.workers.dev enquiry form');

  const rawMessage = parts.join('\n');
  const encodedMessage = encodeURIComponent(rawMessage);

  // Validate phone number format (must contain digits, no + or symbols)
  const rawPhone = (SITE_CONFIG.whatsapp.phoneNumber || '').toString().trim().replace(/[^0-9]/g, '');
  const isConfigured = rawPhone.length >= 7; // Minimal sanity check for international phone

  const url = isConfigured
    ? `https://wa.me/${rawPhone}?text=${encodedMessage}`
    : null;

  return {
    isConfigured,
    rawPhone,
    rawMessage,
    encodedMessage,
    url
  };
}

export function getCampaignAttribution() {
  const keys = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'gclid', 'fbclid'];
  const stored = sessionStorage.getItem('stack-campaign-attribution');
  let attribution = {};
  try { attribution = stored ? JSON.parse(stored) : {}; } catch { attribution = {}; }
  const params = new URLSearchParams(window.location.search);
  keys.forEach((key) => {
    const value = params.get(key);
    if (value) attribution[key] = value.slice(0, 160);
  });
  sessionStorage.setItem('stack-campaign-attribution', JSON.stringify(attribution));
  return attribution;
}

/**
 * Helper to copy text to clipboard with fallback
 */
export async function copyToClipboard(text) {
  if (navigator.clipboard && window.isSecureContext) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fallback below
    }
  }

  // Fallback for older browsers or insecure contexts
  const textArea = document.createElement('textarea');
  textArea.value = text;
  textArea.style.position = 'fixed';
  textArea.style.left = '-999999px';
  textArea.style.top = '-999999px';
  document.body.appendChild(textArea);
  textArea.focus();
  textArea.select();
  let successful = false;
  try {
    successful = document.execCommand('copy');
  } catch (err) {
    console.error('Fallback clipboard error', err);
  }
  document.body.removeChild(textArea);
  return successful;
}
