import React, { useState, useEffect, useMemo } from 'react';
import { 
  X, 
  ExternalLink, 
  Calendar, 
  Clock, 
  CheckCircle2, 
  FileText, 
  Image as ImageIcon, 
  Copy, 
  Check, 
  ChevronLeft, 
  ChevronRight,
  Tag,
  AlertCircle,
  Database,
  Hash,
  Sparkles,
  RefreshCw
} from 'lucide-react';

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'with', 'that', 'this', 'from', 'your', 'you', 'are', 'was',
  'were', 'will', 'would', 'could', 'should', 'have', 'has', 'had', 'not', 'but',
  'what', 'when', 'where', 'which', 'who', 'whom', 'how', 'why', 'all', 'any',
  'both', 'each', 'more', 'most', 'other', 'some', 'such', 'than', 'too', 'very',
  'can', 'just', 'into', 'over', 'after', 'before', 'between', 'under', 'again',
  'further', 'then', 'once', 'here', 'there', 'about', 'above', 'below', 'they',
  'them', 'their', 'ours', 'ourselves', 'these', 'those', 'being', 'been', 'does',
  'did', 'doing', 'make', 'made', 'often', 'show', 'shows', 'another', 'simple',
  'plain', 'language', 'useful', 'save', 'next', 'always', 'ask', 'full', 'later',
  'avoids', 'one', 'two', 'three', 'new', 'post', 'headline', 'tip', 'note',
  'content', 'copy', 'image', 'video', 'reel', 'carousel', 'standard', 'creative',
  'explaining', 'reading', 'including', 'total', 'amount', 'reaches', 'before',
  'subtracted', 'yearly', 'monthly', 'helps', 'help', 'learn', 'know', 'like'
]);

const DOMAIN_TAG_RULES = [
  { keywords: ['ctc', 'gross', 'net', 'salary', 'payslip', 'offer letter', 'payroll', 'deductions'], tags: ['#SalaryBreakup', '#CTCvsNet', '#HRInsights', '#PayrollTips', '#CareerAdvice'] },
  { keywords: ['hr', 'hiring', 'recruit', 'interview', 'resume', 'candidate', 'employee', 'workplace'], tags: ['#HumanResources', '#HiringTips', '#TalentAcquisition', '#WorkplaceCulture'] },
  { keywords: ['tax', 'gst', 'audit', 'accounting', 'itr', 'finance', 'chartered', 'ca'], tags: ['#TaxPlanning', '#Accounting', '#FinanceTips', '#BusinessCompliance'] },
  { keywords: ['skin', 'derma', 'acne', 'glow', 'facial', 'hair', 'laser', 'skincare'], tags: ['#SkinCare', '#Dermatology', '#HealthySkin', '#SkinCareTips'] },
  { keywords: ['spine', 'brain', 'neuro', 'ortho', 'back pain', 'physiotherapy', 'surgery', 'doctor', 'health', 'medical'], tags: ['#Healthcare', '#Wellness', '#MedicalAwareness', '#PatientCare'] },
  { keywords: ['digital', 'marketing', 'seo', 'social media', 'brand', 'ads', 'growth', 'lead'], tags: ['#DigitalMarketing', '#BrandGrowth', '#MarketingStrategy', '#SocialMediaMarketing'] },
  { keywords: ['consulting', 'business', 'strategy', 'startup', 'enterprise'], tags: ['#BusinessConsulting', '#CorporateStrategy', '#GrowthMindset'] }
];

function toPascalTag(str) {
  const cleaned = str
    .replace(/[^a-zA-Z0-9\s]/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join('');
  return cleaned.length >= 2 ? `#${cleaned}` : null;
}

function generateAutoHashtags(post, clientName, variantSeed = 0) {
  const combinedText = [
    post?.topic || '',
    post?.imgContent || '',
    post?.description || ''
  ].join(' ');

  const lowerText = `${clientName || ''} ${combinedText}`.toLowerCase();
  const candidates = [];
  const seen = new Set();

  const addTag = (tag) => {
    if (!tag) return;
    const formatted = tag.startsWith('#') ? tag : `#${tag}`;
    const clean = '#' + formatted.slice(1).replace(/[^a-zA-Z0-9_]/g, '');
    if (clean.length < 3 || clean.length > 32) return;
    const key = clean.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      candidates.push(clean);
    }
  };

  // 1. Keep any existing hashtags found in the copy
  const existingMatches = combinedText.match(/#[a-zA-Z0-9_]+/g) || [];
  existingMatches.forEach(addTag);

  // 2. Client brand hashtag
  if (clientName) {
    addTag(toPascalTag(clientName));
  }

  // 3. Domain-specific curated hashtags
  const domainMatches = [];
  DOMAIN_TAG_RULES.forEach(rule => {
    if (rule.keywords.some(kw => lowerText.includes(kw))) {
      domainMatches.push(...rule.tags);
    }
  });

  // 4. Extract top meaningful keywords from topic & copy
  const wordFreq = {};
  const words = combinedText
    .replace(/https?:\/\/\S+/g, ' ')
    .replace(/[^a-zA-Z0-9\s]/g, ' ')
    .split(/\s+/);

  words.forEach((raw) => {
    const w = raw.trim();
    const lw = w.toLowerCase();
    if (lw.length < 3 || STOP_WORDS.has(lw) || /^\d+$/.test(lw)) return;
    const label = w === w.toUpperCase() && w.length <= 5 ? w : w.charAt(0).toUpperCase() + w.slice(1).toLowerCase();
    wordFreq[label] = (wordFreq[label] || 0) + 1;
  });

  const sortedKeywordTags = Object.entries(wordFreq)
    .sort((a, b) => b[1] - a[1])
    .map(([word]) => `#${word}`);

  // Rotate pool slightly when user clicks Regenerate
  const pool = [...domainMatches, ...sortedKeywordTags];
  if (pool.length > 0 && variantSeed > 0) {
    const shift = (variantSeed * 3) % pool.length;
    const rotated = [...pool.slice(shift), ...pool.slice(0, shift)];
    rotated.forEach(addTag);
  } else {
    pool.forEach(addTag);
  }

  // 5. Post type tag if helpful
  if (post?.postType) {
    const pt = post.postType.toLowerCase();
    if (pt.includes('reel')) addTag('#Reels');
    else if (pt.includes('carousel')) addTag('#CarouselPost');
    else if (pt.includes('video')) addTag('#VideoContent');
  }

  return candidates.slice(0, 12);
}

export default function PostDetailsModal({ posts, clientName, date, onClose }) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [copiedKey, setCopiedKey] = useState(null);
  const [variantSeed, setVariantSeed] = useState(0);
  const [disabledTags, setDisabledTags] = useState({});

  const currentPost = (posts && posts[currentIndex]) || (posts && posts[0]) || null;
  const total = posts ? posts.length : 0;

  useEffect(() => {
    setDisabledTags({});
  }, [currentIndex, variantSeed, currentPost?.id]);

  const generatedTags = useMemo(
    () => (currentPost ? generateAutoHashtags(currentPost, clientName, variantSeed) : []),
    [currentPost, clientName, variantSeed]
  );

  if (!posts || posts.length === 0 || !currentPost) return null;

  const activeTags = generatedTags.filter(t => !disabledTags[t]);
  const hashtagString = activeTags.join(' ');

  const toggleTag = (tag) => {
    setDisabledTags(prev => ({ ...prev, [tag]: !prev[tag] }));
  };

  const handleCopyText = (text, key = 'default') => {
    if (!text) return;
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const formatDateLabel = (dStr) => {
    if (!dStr) return '';
    try {
      const parts = dStr.split('-');
      const dt = new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10));
      return dt.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
    } catch {
      return dStr;
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs transition-opacity animate-in fade-in">
      <div 
        className="bg-white rounded-xl shadow-2xl border border-zinc-200 w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden text-zinc-900"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-zinc-200 flex items-center justify-between bg-zinc-50/80">
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-lg bg-emerald-100 text-emerald-800 flex items-center justify-center font-bold text-sm">
              {clientName.charAt(0).toUpperCase()}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-semibold text-base text-zinc-900 leading-tight">{clientName}</h3>
                <span className="text-xs px-2 py-0.5 rounded-full bg-zinc-200 text-zinc-700 font-medium">
                  Row #{currentPost.rowIndex || 'N/A'}
                </span>
                {currentPost.isPosted && (
                  <span
                    style={{ backgroundColor: currentPost.colGColor || '#00FF00' }}
                    className="text-xs px-2 py-0.5 rounded-full text-zinc-950 font-bold border border-green-600/50"
                  >
                    POSTED
                  </span>
                )}
              </div>
              <p className="text-xs text-zinc-500 flex items-center gap-1.5 mt-0.5">
                <Calendar className="w-3.5 h-3.5 text-zinc-400" />
                Scheduled for {formatDateLabel(date)}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {total > 1 && (
              <div className="flex items-center gap-1 mr-2 bg-zinc-200/80 rounded-lg p-1">
                <button
                  type="button"
                  onClick={() => setCurrentIndex((prev) => (prev > 0 ? prev - 1 : total - 1))}
                  className="p-1 rounded hover:bg-white text-zinc-700 transition"
                  title="Previous post on this date"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="text-xs font-semibold px-1 text-zinc-700">
                  {currentIndex + 1} of {total}
                </span>
                <button
                  type="button"
                  onClick={() => setCurrentIndex((prev) => (prev < total - 1 ? prev + 1 : 0))}
                  className="p-1 rounded hover:bg-white text-zinc-700 transition"
                  title="Next post on this date"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            )}
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-700 hover:bg-zinc-100 transition"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Multi-post tabs if > 1 */}
        {total > 1 && (
          <div className="flex border-b border-zinc-200 bg-zinc-50/50 px-6 gap-2 overflow-x-auto py-1.5">
            {posts.map((p, idx) => (
              <button
                key={p.id || idx}
                onClick={() => setCurrentIndex(idx)}
                className={`text-xs px-3 py-1 rounded-md font-medium transition whitespace-nowrap ${
                  currentIndex === idx
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'text-zinc-600 hover:bg-zinc-200'
                }`}
              >
                Post #{idx + 1}: {p.topic ? (p.topic.length > 20 ? p.topic.slice(0, 20) + '...' : p.topic) : p.postType}
              </button>
            ))}
          </div>
        )}

        {/* Content body */}
        <div className="p-6 overflow-y-auto space-y-5 text-sm">
          {/* Top metadata pill row */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div className="p-2.5 rounded-lg border border-zinc-200 bg-zinc-50/60">
              <span className="text-[11px] font-medium text-zinc-500 uppercase tracking-wider block">Post Type</span>
              <span className="inline-flex items-center gap-1 font-semibold text-zinc-800 mt-0.5">
                <Tag className="w-3.5 h-3.5 text-emerald-600" />
                {currentPost.postType || 'Standard Creative'}
              </span>
            </div>

            <div className="p-2.5 rounded-lg border border-zinc-200 bg-zinc-50/60">
              <span className="text-[11px] font-medium text-zinc-500 uppercase tracking-wider block">Internal Deadline</span>
              <span className="font-semibold text-zinc-800 mt-0.5 block">
                {currentPost.internalDeadline || 'Not specified'}
              </span>
            </div>

            <div className="p-2.5 rounded-lg border border-zinc-200 bg-zinc-50/60 col-span-2 sm:col-span-1">
              <span className="text-[11px] font-medium text-zinc-500 uppercase tracking-wider block">Client Approval</span>
              <span className={`inline-flex items-center gap-1 font-semibold mt-0.5 ${
                currentPost.clientApproval && currentPost.clientApproval.toLowerCase().includes('approved')
                  ? 'text-emerald-700'
                  : 'text-zinc-700'
              }`}>
                {currentPost.clientApproval ? (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                    {currentPost.clientApproval}
                  </>
                ) : 'Not Recorded'}
              </span>
            </div>
          </div>

          {/* Topic */}
          <div>
            <h4 className="text-xs font-semibold text-zinc-500 uppercase tracking-wider mb-1">Post Topic</h4>
            <div className="p-3 bg-zinc-50 border border-zinc-200 rounded-lg font-medium text-zinc-900">
              {currentPost.topic || 'No explicit topic specified'}
            </div>
          </div>

          {/* Image Content / Visual Copy */}
          {currentPost.imgContent && (
            <div>
              <div className="flex items-center justify-between mb-1">
                <h4 className="text-xs font-semibold text-zinc-500 uppercase tracking-wider flex items-center gap-1.5">
                  <ImageIcon className="w-3.5 h-3.5 text-zinc-400" />
                  Image Content (Copy on Creative)
                </h4>
                <button
                  type="button"
                  onClick={() => handleCopyText(currentPost.imgContent, 'img')}
                  className="text-xs text-zinc-500 hover:text-zinc-800 flex items-center gap-1 cursor-pointer"
                >
                  {copiedKey === 'img' ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                  {copiedKey === 'img' ? 'Copied' : 'Copy'}
                </button>
              </div>
              <div className="p-3 bg-zinc-50/80 border border-zinc-200 rounded-lg text-zinc-700 whitespace-pre-wrap leading-relaxed text-xs">
                {currentPost.imgContent}
              </div>
            </div>
          )}

          {/* Post Description / Body Copy */}
          {currentPost.description && (
            <div>
              <div className="flex items-center justify-between mb-1">
                <h4 className="text-xs font-semibold text-zinc-500 uppercase tracking-wider flex items-center gap-1.5">
                  <FileText className="w-3.5 h-3.5 text-zinc-400" />
                  Post Description / Body Copy
                </h4>
                <button
                  type="button"
                  onClick={() => handleCopyText(currentPost.description, 'desc')}
                  className="text-xs text-zinc-500 hover:text-zinc-800 flex items-center gap-1 cursor-pointer"
                >
                  {copiedKey === 'desc' ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                  {copiedKey === 'desc' ? 'Copied' : 'Copy'}
                </button>
              </div>
              <div className="p-3.5 bg-zinc-50 border border-zinc-200 rounded-lg text-zinc-800 whitespace-pre-wrap leading-relaxed text-xs">
                {currentPost.description}
              </div>
            </div>
          )}

          {/* Auto-Generated Hashtags */}
          <div className="p-3.5 bg-emerald-50/40 border border-emerald-200/80 rounded-lg space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-xs font-semibold text-emerald-900 uppercase tracking-wider flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
                Auto-Generated Hashtags
                <span className="text-[10px] font-medium text-emerald-700 bg-emerald-100 px-1.5 py-0.5 rounded-full normal-case">
                  {activeTags.length} selected
                </span>
              </h4>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setVariantSeed(s => s + 1)}
                  className="text-xs text-emerald-700 hover:text-emerald-900 bg-white border border-emerald-200 hover:border-emerald-300 px-2 py-1 rounded-md flex items-center gap-1 transition cursor-pointer"
                  title="Generate another variation"
                >
                  <RefreshCw className="w-3 h-3" />
                  Regenerate
                </button>
                <button
                  type="button"
                  onClick={() => handleCopyText(hashtagString, 'hashtags')}
                  disabled={!hashtagString}
                  className="text-xs text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 px-2.5 py-1 rounded-md flex items-center gap-1 font-medium transition cursor-pointer"
                >
                  {copiedKey === 'hashtags' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                  {copiedKey === 'hashtags' ? 'Copied!' : 'Copy Hashtags'}
                </button>
                {currentPost.description && (
                  <button
                    type="button"
                    onClick={() => handleCopyText(`${currentPost.description}\n\n${hashtagString}`.trim(), 'captionTags')}
                    disabled={!hashtagString}
                    className="text-xs text-emerald-800 bg-emerald-100 hover:bg-emerald-200 disabled:opacity-40 px-2.5 py-1 rounded-md flex items-center gap-1 font-medium transition cursor-pointer"
                  >
                    {copiedKey === 'captionTags' ? <Check className="w-3 h-3" /> : <Hash className="w-3 h-3" />}
                    {copiedKey === 'captionTags' ? 'Copied!' : 'Copy Caption + Tags'}
                  </button>
                )}
              </div>
            </div>

            {generatedTags.length > 0 ? (
              <div className="flex flex-wrap gap-1.5">
                {generatedTags.map((tag) => {
                  const isDisabled = !!disabledTags[tag];
                  return (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => toggleTag(tag)}
                      title={isDisabled ? 'Click to include hashtag' : 'Click to remove hashtag'}
                      className={`text-xs px-2 py-1 rounded-md border transition cursor-pointer ${
                        isDisabled
                          ? 'bg-zinc-100 text-zinc-400 border-zinc-200 line-through'
                          : 'bg-white text-emerald-800 border-emerald-200 hover:bg-emerald-100/70 font-medium'
                      }`}
                    >
                      {tag}
                    </button>
                  );
                })}
              </div>
            ) : (
              <p className="text-xs text-zinc-500">Add post topic or description to generate hashtags.</p>
            )}
          </div>

          {/* Creative / Drive Link */}
          {currentPost.creativeLink ? (
            <div className="p-3 bg-emerald-50/60 border border-emerald-200 rounded-lg flex items-center justify-between">
              <div className="flex items-center gap-2 overflow-hidden mr-3">
                <ExternalLink className="w-4 h-4 text-emerald-700 shrink-0" />
                <div className="truncate">
                  <p className="text-xs font-medium text-emerald-900">Creative Asset Attached</p>
                  <p className="text-[11px] text-emerald-700 truncate">{currentPost.creativeLink}</p>
                </div>
              </div>
              <a
                href={currentPost.creativeLink}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium rounded-lg shrink-0 flex items-center gap-1 transition shadow-xs"
              >
                <span>Open Link</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          ) : (
            <div className="p-2.5 bg-zinc-50 border border-zinc-200 rounded-lg text-zinc-500 text-xs flex items-center gap-2">
              <ExternalLink className="w-3.5 h-3.5 text-zinc-400" />
              <span>No creative asset link attached to this entry</span>
            </div>
          )}

          {/* Date Tracking Breakdown (Strict separate Posting Date vs Data Entry Date) */}
          <div className="p-3.5 bg-zinc-50 border border-zinc-200 rounded-lg space-y-2">
            <h5 className="text-[11px] font-semibold text-zinc-600 uppercase tracking-wider flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-zinc-400" />
              Date Tracking & Entry Audit
            </h5>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
              <div className="bg-white p-2 rounded border border-zinc-200">
                <span className="text-[11px] text-zinc-500 block">Scheduled Posting Date:</span>
                <span className="font-semibold text-emerald-700">{currentPost.postingDate}</span>
              </div>

              <div className="bg-white p-2 rounded border border-zinc-200">
                <span className="text-[11px] text-zinc-500 block">Data-Entry Date (Added to Sheet):</span>
                {currentPost.dataEntryDate && currentPost.dataEntryDate !== 'Not Available' ? (
                  <span className="font-semibold text-blue-700">
                    {new Date(currentPost.dataEntryDate).toLocaleString()}
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 font-medium text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded text-[11px]">
                    <AlertCircle className="w-3 h-3" />
                    Not Available (Historical Record)
                  </span>
                )}
              </div>

              {currentPost.structuringDate && (
                <div className="bg-white p-2 rounded border border-zinc-200 col-span-1 sm:col-span-2">
                  <span className="text-[11px] text-zinc-500 block">Content Structuring Date (Col B):</span>
                  <span className="font-medium text-zinc-800">{currentPost.structuringDate}</span>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-3 border-t border-zinc-200 bg-zinc-50 flex items-center justify-between text-xs text-zinc-500">
          <span className="flex items-center gap-1.5">
            <Database className="w-3.5 h-3.5 text-zinc-400" />
            Worksheet: <strong>{currentPost.sheetName}</strong>
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 bg-zinc-800 hover:bg-zinc-900 text-white rounded-lg font-medium transition"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
