'use client'

import { useState, useRef, useEffect } from 'react'
import { callAIAgent, uploadFiles } from '@/lib/aiAgent'
import { useLyzrAgentEvents } from '@/lib/lyzrAgentEvents'
import { AgentActivityPanel } from '@/components/AgentActivityPanel'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import { Switch } from '@/components/ui/switch'
import { Progress } from '@/components/ui/progress'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Checkbox } from '@/components/ui/checkbox'
import { Collapsible, CollapsibleTrigger, CollapsibleContent } from '@/components/ui/collapsible'
import { Loader2, Check, ChevronDown, ChevronUp, Upload, FileText, Shield, Heart, Activity, Mic, MicOff, Phone, PhoneOff, Clock, AlertTriangle, CheckCircle2, ArrowRight, User, Scale, Stethoscope, Brain, Leaf, Star, X, Info } from 'lucide-react'

// ---- CONSTANTS ----
const HEALTH_AGENT_ID = '6994948c002a67197d38f0b1'
const VOICE_AGENT_ID = '699494a5c2206719ff3ab4f9'
const POLICY_AGENT_ID = '699494c6e36d5b656d5d780a'

const AGENTS = [
  { id: HEALTH_AGENT_ID, name: 'Health Assessment & Routing Agent', purpose: 'Analyzes health data and determines assessment pathway' },
  { id: VOICE_AGENT_ID, name: 'Telemedical Voice Agent', purpose: 'Conducts voice-based medical interview' },
  { id: POLICY_AGENT_ID, name: 'Policy Recommendation Agent', purpose: 'Generates personalized policy recommendations' },
]

const CONDITIONS_LIST = [
  { id: 'diabetes', label: 'Diabetes' },
  { id: 'hypertension', label: 'Hypertension' },
  { id: 'heart_disease', label: 'Heart Disease' },
  { id: 'asthma', label: 'Asthma' },
  { id: 'cancer_history', label: 'Cancer History' },
  { id: 'thyroid', label: 'Thyroid' },
  { id: 'none', label: 'None' },
]

// ---- TYPES ----
interface HealthFormData {
  name: string
  age: string
  gender: string
  height: string
  weight: string
  conditions: string[]
  medications: string
  smoking: string
  alcohol: string
  exercise: string
  diet: string
  stress: string
}

interface HealthAssessmentResult {
  routing_decision: string
  reasoning: string
  risk_factors: string[]
  health_summary: string
  bmi: number
  risk_level: string
}

interface PolicyResult {
  coverage_tier: string
  recommended_policy_amount: string
  estimated_annual_premium: string
  policy_term: string
  risk_score: number
  risk_level: string
  exclusions: string[]
  reasoning: string
  wellness_suggestions: string[]
  health_data_summary: string
}

// ---- SAMPLE DATA ----
const SAMPLE_FORM_DATA: HealthFormData = {
  name: 'Jonathan Whitfield',
  age: '42',
  gender: 'male',
  height: '178',
  weight: '82',
  conditions: ['hypertension'],
  medications: 'Lisinopril 10mg daily',
  smoking: 'former',
  alcohol: 'occasional',
  exercise: '3-5x',
  diet: 'good',
  stress: 'moderate',
}

const SAMPLE_HEALTH_RESULT: HealthAssessmentResult = {
  routing_decision: 'telemedical',
  reasoning: 'Based on the applicant\'s profile, a telemedical assessment is sufficient. The applicant has controlled hypertension with medication, is a former smoker, and maintains a generally healthy lifestyle. BMI falls within the overweight category but does not indicate severe risk requiring physical examination.',
  risk_factors: ['Controlled hypertension', 'Former smoker', 'Slightly elevated BMI'],
  health_summary: 'Jonathan is a 42-year-old male with controlled hypertension managed by Lisinopril. Former smoker with moderate stress levels. Active lifestyle with regular exercise and good dietary habits.',
  bmi: 25.9,
  risk_level: 'moderate',
}

const SAMPLE_POLICY_RESULT: PolicyResult = {
  coverage_tier: 'Enhanced',
  recommended_policy_amount: '$500,000',
  estimated_annual_premium: '$2,340',
  policy_term: '20 Years',
  risk_score: 38,
  risk_level: 'moderate',
  exclusions: ['Pre-existing hypertension complications within first 24 months', 'Smoking-related conditions if smoking resumes'],
  reasoning: 'Given the moderate risk profile with controlled hypertension and former smoking status, the Enhanced tier provides comprehensive coverage with reasonable premiums. The applicant\'s active lifestyle and good dietary habits are favorable factors that support a lower risk score within the moderate range.',
  wellness_suggestions: ['Continue current exercise regimen of 3-5 times per week', 'Monitor blood pressure regularly and maintain medication compliance', 'Consider stress management techniques such as meditation', 'Annual comprehensive health check recommended', 'Maintain smoke-free status'],
  health_data_summary: 'Male, 42 years old, BMI 25.9, controlled hypertension on Lisinopril, former smoker, moderate stress, active lifestyle with good diet.',
}

// ---- HELPERS ----
function renderMarkdown(text: string) {
  if (!text) return null
  return (
    <div className="space-y-2">
      {text.split('\n').map((line, i) => {
        if (line.startsWith('### ')) return <h4 key={i} className="font-semibold text-sm mt-3 mb-1">{line.slice(4)}</h4>
        if (line.startsWith('## ')) return <h3 key={i} className="font-semibold text-base mt-3 mb-1">{line.slice(3)}</h3>
        if (line.startsWith('# ')) return <h2 key={i} className="font-bold text-lg mt-4 mb-2">{line.slice(2)}</h2>
        if (line.startsWith('- ') || line.startsWith('* ')) return <li key={i} className="ml-4 list-disc text-sm">{formatInline(line.slice(2))}</li>
        if (/^\d+\.\s/.test(line)) return <li key={i} className="ml-4 list-decimal text-sm">{formatInline(line.replace(/^\d+\.\s/, ''))}</li>
        if (!line.trim()) return <div key={i} className="h-1" />
        return <p key={i} className="text-sm leading-relaxed">{formatInline(line)}</p>
      })}
    </div>
  )
}

function formatInline(text: string) {
  const parts = text.split(/\*\*(.*?)\*\*/g)
  if (parts.length === 1) return text
  return parts.map((part, i) => i % 2 === 1 ? <strong key={i} className="font-semibold">{part}</strong> : part)
}

function parseAgentResult(raw: unknown): Record<string, unknown> {
  if (!raw) return {}
  if (typeof raw === 'string') {
    try { return JSON.parse(raw) } catch { return { text: raw } }
  }
  if (typeof raw === 'object') return raw as Record<string, unknown>
  return {}
}

function formatTime(seconds: number): string {
  const m = Math.floor(seconds / 60)
  const s = seconds % 60
  return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`
}

function getRiskColor(level: string): string {
  const l = (level || '').toLowerCase()
  if (l === 'low') return 'bg-green-100 text-green-800 border-green-300'
  if (l === 'moderate') return 'bg-amber-100 text-amber-800 border-amber-300'
  if (l === 'high') return 'bg-red-100 text-red-800 border-red-300'
  return 'bg-muted text-muted-foreground'
}

function getTierColor(tier: string): string {
  const t = (tier || '').toLowerCase()
  if (t === 'standard') return 'bg-blue-100 text-blue-800 border-blue-300'
  if (t === 'enhanced') return 'bg-purple-100 text-purple-800 border-purple-300'
  if (t === 'premium') return 'bg-amber-100 text-amber-800 border-amber-300'
  return 'bg-muted text-muted-foreground'
}

// ---- STEPPER COMPONENT ----
function Stepper({ currentStep, steps }: { currentStep: number; steps: { label: string; icon: React.ReactNode }[] }) {
  return (
    <div className="flex items-center justify-center gap-0">
      {steps.map((step, i) => (
        <div key={i} className="flex items-center">
          <div className="flex items-center gap-2">
            <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium transition-all duration-300 ${i < currentStep ? 'bg-green-600 text-white' : i === currentStep ? 'bg-primary text-primary-foreground shadow-md' : 'bg-muted text-muted-foreground'}`}>
              {i < currentStep ? <Check className="h-4 w-4" /> : step.icon}
            </div>
            <span className={`text-xs font-medium hidden md:inline transition-colors duration-300 ${i === currentStep ? 'text-foreground' : 'text-muted-foreground'}`}>{step.label}</span>
          </div>
          {i < steps.length - 1 && (
            <div className={`w-8 md:w-16 h-0.5 mx-2 transition-colors duration-300 ${i < currentStep ? 'bg-green-600' : 'bg-muted'}`} />
          )}
        </div>
      ))}
    </div>
  )
}

// ---- HEALTH INTAKE FORM ----
function HealthIntakeForm({
  formData,
  setFormData,
  onSubmit,
  loading,
  error,
}: {
  formData: HealthFormData
  setFormData: React.Dispatch<React.SetStateAction<HealthFormData>>
  onSubmit: () => void
  loading: boolean
  error: string | null
}) {
  const handleConditionToggle = (conditionId: string) => {
    setFormData(prev => {
      if (conditionId === 'none') {
        return { ...prev, conditions: prev.conditions.includes('none') ? [] : ['none'] }
      }
      const filtered = prev.conditions.filter(c => c !== 'none')
      return {
        ...prev,
        conditions: filtered.includes(conditionId) ? filtered.filter(c => c !== conditionId) : [...filtered, conditionId],
      }
    })
  }

  return (
    <div className="space-y-6">
      {/* Personal Info */}
      <Card className="shadow-md border-border/50">
        <CardHeader className="pb-4">
          <CardTitle className="font-serif text-lg flex items-center gap-2"><User className="h-5 w-5 text-primary" /> Personal Information</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <Label htmlFor="name" className="text-sm font-medium">Full Name</Label>
            <Input id="name" placeholder="Enter your full name" value={formData.name} onChange={e => setFormData(prev => ({ ...prev, name: e.target.value }))} className="mt-1" />
          </div>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
            <div>
              <Label htmlFor="age" className="text-sm font-medium">Age</Label>
              <Input id="age" type="number" placeholder="30" value={formData.age} onChange={e => setFormData(prev => ({ ...prev, age: e.target.value }))} className="mt-1" />
            </div>
            <div>
              <Label className="text-sm font-medium">Gender</Label>
              <Select value={formData.gender} onValueChange={v => setFormData(prev => ({ ...prev, gender: v }))}>
                <SelectTrigger className="mt-1"><SelectValue placeholder="Select" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="male">Male</SelectItem>
                  <SelectItem value="female">Female</SelectItem>
                  <SelectItem value="other">Other</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="col-span-2 md:col-span-1 grid grid-cols-2 gap-2">
              <div>
                <Label htmlFor="height" className="text-sm font-medium">Height (cm)</Label>
                <Input id="height" type="number" placeholder="175" value={formData.height} onChange={e => setFormData(prev => ({ ...prev, height: e.target.value }))} className="mt-1" />
              </div>
              <div>
                <Label htmlFor="weight" className="text-sm font-medium">Weight (kg)</Label>
                <Input id="weight" type="number" placeholder="70" value={formData.weight} onChange={e => setFormData(prev => ({ ...prev, weight: e.target.value }))} className="mt-1" />
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Medical History */}
      <Card className="shadow-md border-border/50">
        <CardHeader className="pb-4">
          <CardTitle className="font-serif text-lg flex items-center gap-2"><Heart className="h-5 w-5 text-primary" /> Medical History</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <Label className="text-sm font-medium mb-3 block">Pre-existing Conditions</Label>
            <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
              {CONDITIONS_LIST.map(c => (
                <label key={c.id} className={`flex items-center gap-2 p-2.5 rounded-lg border cursor-pointer transition-all duration-200 hover:shadow-sm ${formData.conditions.includes(c.id) ? 'bg-primary/10 border-primary/40' : 'bg-card border-border/50'}`}>
                  <Checkbox checked={formData.conditions.includes(c.id)} onCheckedChange={() => handleConditionToggle(c.id)} />
                  <span className="text-sm">{c.label}</span>
                </label>
              ))}
            </div>
          </div>
          <div>
            <Label htmlFor="medications" className="text-sm font-medium">Current Medications</Label>
            <Textarea id="medications" placeholder="List any current medications and dosages..." value={formData.medications} onChange={e => setFormData(prev => ({ ...prev, medications: e.target.value }))} rows={3} className="mt-1" />
          </div>
        </CardContent>
      </Card>

      {/* Lifestyle */}
      <Card className="shadow-md border-border/50">
        <CardHeader className="pb-4">
          <CardTitle className="font-serif text-lg flex items-center gap-2"><Leaf className="h-5 w-5 text-primary" /> Lifestyle Assessment</CardTitle>
        </CardHeader>
        <CardContent className="space-y-5">
          {/* Smoking - Radio Cards */}
          <div>
            <Label className="text-sm font-medium mb-3 block">Smoking Status</Label>
            <div className="grid grid-cols-3 gap-3">
              {[
                { value: 'never', label: 'Never' },
                { value: 'former', label: 'Former' },
                { value: 'current', label: 'Current' },
              ].map(opt => (
                <button key={opt.value} type="button" onClick={() => setFormData(prev => ({ ...prev, smoking: opt.value }))} className={`p-3 rounded-lg border text-sm font-medium transition-all duration-200 ${formData.smoking === opt.value ? 'bg-primary text-primary-foreground border-primary shadow-sm' : 'bg-card border-border/50 hover:bg-muted/50'}`}>
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <Label className="text-sm font-medium">Alcohol Consumption</Label>
              <Select value={formData.alcohol} onValueChange={v => setFormData(prev => ({ ...prev, alcohol: v }))}>
                <SelectTrigger className="mt-1"><SelectValue placeholder="Select" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">None</SelectItem>
                  <SelectItem value="occasional">Occasional</SelectItem>
                  <SelectItem value="regular">Regular</SelectItem>
                  <SelectItem value="heavy">Heavy</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-sm font-medium">Exercise Frequency</Label>
              <Select value={formData.exercise} onValueChange={v => setFormData(prev => ({ ...prev, exercise: v }))}>
                <SelectTrigger className="mt-1"><SelectValue placeholder="Select" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="sedentary">Sedentary</SelectItem>
                  <SelectItem value="1-2x">1-2x per week</SelectItem>
                  <SelectItem value="3-5x">3-5x per week</SelectItem>
                  <SelectItem value="daily">Daily</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-sm font-medium">Diet Quality</Label>
              <Select value={formData.diet} onValueChange={v => setFormData(prev => ({ ...prev, diet: v }))}>
                <SelectTrigger className="mt-1"><SelectValue placeholder="Select" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="poor">Poor</SelectItem>
                  <SelectItem value="average">Average</SelectItem>
                  <SelectItem value="good">Good</SelectItem>
                  <SelectItem value="excellent">Excellent</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-sm font-medium">Stress Level</Label>
              <Select value={formData.stress} onValueChange={v => setFormData(prev => ({ ...prev, stress: v }))}>
                <SelectTrigger className="mt-1"><SelectValue placeholder="Select" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="low">Low</SelectItem>
                  <SelectItem value="moderate">Moderate</SelectItem>
                  <SelectItem value="high">High</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      {error && (
        <div className="p-4 rounded-lg bg-red-50 border border-red-200 flex items-start gap-3">
          <AlertTriangle className="h-5 w-5 text-red-500 mt-0.5 shrink-0" />
          <p className="text-sm text-red-700">{error}</p>
        </div>
      )}

      <Button onClick={onSubmit} disabled={loading || !formData.name || !formData.age || !formData.gender || !formData.height || !formData.weight} className="w-full h-12 text-base font-semibold shadow-lg transition-all duration-300 hover:shadow-xl">
        {loading ? <><Loader2 className="mr-2 h-5 w-5 animate-spin" /> Assessing Health Profile...</> : <><Stethoscope className="mr-2 h-5 w-5" /> Assess My Health</>}
      </Button>
    </div>
  )
}

// ---- HEALTH ASSESSMENT RESULT CARD ----
function HealthResultCard({
  result,
  onContinue,
}: {
  result: HealthAssessmentResult
  onContinue: () => void
}) {
  const isPhysical = (result.routing_decision || '').toLowerCase() === 'physical'
  const riskFactors = Array.isArray(result.risk_factors) ? result.risk_factors : []

  return (
    <Card className="shadow-lg border-border/50 mt-6">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="font-serif text-lg">Health Assessment Results</CardTitle>
          <Badge className={getRiskColor(result.risk_level || '')}>{(result.risk_level || 'Unknown').charAt(0).toUpperCase() + (result.risk_level || 'Unknown').slice(1)} Risk</Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Routing Decision */}
        <div className={`p-4 rounded-lg border-2 ${isPhysical ? 'bg-amber-50/80 border-amber-300' : 'bg-green-50/80 border-green-300'}`}>
          <div className="flex items-center gap-3">
            {isPhysical ? <FileText className="h-6 w-6 text-amber-600" /> : <Phone className="h-6 w-6 text-green-600" />}
            <div>
              <p className="text-sm font-semibold">{isPhysical ? 'Physical Medical Checkup Required' : 'Telemedical Assessment Recommended'}</p>
              <p className="text-xs text-muted-foreground mt-0.5">{isPhysical ? 'Upload your medical report to proceed' : 'Complete a voice-based medical interview'}</p>
            </div>
          </div>
        </div>

        {/* BMI */}
        {typeof result.bmi === 'number' && result.bmi > 0 && (
          <div className="flex items-center gap-3 p-3 rounded-lg bg-muted/50">
            <Scale className="h-5 w-5 text-primary" />
            <div>
              <span className="text-sm font-medium">BMI: {result.bmi.toFixed(1)}</span>
              <span className="text-xs text-muted-foreground ml-2">
                {result.bmi < 18.5 ? 'Underweight' : result.bmi < 25 ? 'Normal' : result.bmi < 30 ? 'Overweight' : 'Obese'}
              </span>
            </div>
          </div>
        )}

        {/* Risk Factors */}
        {riskFactors.length > 0 && (
          <div>
            <p className="text-sm font-semibold mb-2 flex items-center gap-2"><AlertTriangle className="h-4 w-4 text-amber-500" /> Risk Factors</p>
            <div className="flex flex-wrap gap-2">
              {riskFactors.map((rf, i) => (
                <Badge key={i} variant="outline" className="text-xs bg-amber-50 text-amber-700 border-amber-200">{rf}</Badge>
              ))}
            </div>
          </div>
        )}

        {/* Health Summary */}
        {result.health_summary && (
          <div>
            <p className="text-sm font-semibold mb-1">Health Summary</p>
            <div className="text-sm text-muted-foreground leading-relaxed">{renderMarkdown(result.health_summary)}</div>
          </div>
        )}

        {/* Reasoning */}
        {result.reasoning && (
          <div>
            <p className="text-sm font-semibold mb-1">Assessment Reasoning</p>
            <div className="text-sm text-muted-foreground leading-relaxed">{renderMarkdown(result.reasoning)}</div>
          </div>
        )}

        <Button onClick={onContinue} className="w-full mt-4">
          Continue to {isPhysical ? 'Report Upload' : 'Telemedical Assessment'} <ArrowRight className="ml-2 h-4 w-4" />
        </Button>
      </CardContent>
    </Card>
  )
}

// ---- PHYSICAL UPLOAD STEP ----
function PhysicalUploadStep({
  onComplete,
  uploadedAssetIds,
  setUploadedAssetIds,
}: {
  onComplete: () => void
  uploadedAssetIds: string[]
  setUploadedAssetIds: (ids: string[]) => void
}) {
  const [uploading, setUploading] = useState(false)
  const [uploadError, setUploadError] = useState<string | null>(null)
  const [fileName, setFileName] = useState<string | null>(null)
  const [fileSize, setFileSize] = useState<number | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const handleUpload = async (file: File) => {
    setUploading(true)
    setUploadError(null)
    setFileName(file.name)
    setFileSize(file.size)

    try {
      const result = await uploadFiles(file)
      if (result.success && Array.isArray(result.asset_ids) && result.asset_ids.length > 0) {
        setUploadedAssetIds(result.asset_ids)
      } else {
        setUploadError(result.error || 'Upload failed. Please try again.')
      }
    } catch {
      setUploadError('Network error during upload.')
    } finally {
      setUploading(false)
    }
  }

  return (
    <div className="space-y-6">
      <Card className="shadow-md border-border/50">
        <CardHeader>
          <CardTitle className="font-serif text-lg flex items-center gap-2"><FileText className="h-5 w-5 text-primary" /> Physical Checkup Report</CardTitle>
          <CardDescription>Upload your medical examination report to proceed with the assessment.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Instructions */}
          <div className="p-4 rounded-lg bg-muted/50 border border-border/30 space-y-2">
            <p className="text-sm font-semibold flex items-center gap-2"><Info className="h-4 w-4 text-primary" /> Required Documents</p>
            <ul className="space-y-1.5 text-sm text-muted-foreground">
              <li className="flex items-center gap-2"><Check className="h-3.5 w-3.5 text-green-500" /> Complete blood panel (CBC, metabolic panel)</li>
              <li className="flex items-center gap-2"><Check className="h-3.5 w-3.5 text-green-500" /> Blood pressure and heart rate readings</li>
              <li className="flex items-center gap-2"><Check className="h-3.5 w-3.5 text-green-500" /> Any specialist consultation reports</li>
              <li className="flex items-center gap-2"><Check className="h-3.5 w-3.5 text-green-500" /> Imaging results if applicable</li>
            </ul>
          </div>

          {/* Dropzone */}
          <div onClick={() => fileInputRef.current?.click()} className={`border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-all duration-200 hover:border-primary/60 hover:bg-primary/5 ${uploading ? 'border-primary/40 bg-primary/5' : uploadedAssetIds.length > 0 ? 'border-green-400 bg-green-50/50' : 'border-border'}`}>
            <input ref={fileInputRef} type="file" accept=".pdf" className="hidden" onChange={e => { const f = e.target.files?.[0]; if (f) handleUpload(f) }} />
            {uploading ? (
              <div className="space-y-3">
                <Loader2 className="h-10 w-10 animate-spin mx-auto text-primary" />
                <p className="text-sm font-medium">Uploading {fileName}...</p>
                <Progress value={65} className="h-2 max-w-xs mx-auto" />
              </div>
            ) : uploadedAssetIds.length > 0 ? (
              <div className="space-y-2">
                <CheckCircle2 className="h-10 w-10 mx-auto text-green-500" />
                <p className="text-sm font-semibold text-green-700">Upload Successful</p>
                <p className="text-xs text-muted-foreground">{fileName} ({fileSize ? (fileSize / 1024).toFixed(1) + ' KB' : ''})</p>
              </div>
            ) : (
              <div className="space-y-2">
                <Upload className="h-10 w-10 mx-auto text-muted-foreground" />
                <p className="text-sm font-medium">Drop your PDF report here or click to browse</p>
                <p className="text-xs text-muted-foreground">Accepts PDF files up to 10MB</p>
              </div>
            )}
          </div>

          {uploadError && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 flex items-start gap-2">
              <AlertTriangle className="h-4 w-4 text-red-500 mt-0.5 shrink-0" />
              <p className="text-sm text-red-700">{uploadError}</p>
            </div>
          )}
        </CardContent>
      </Card>

      <Button onClick={onComplete} disabled={uploadedAssetIds.length === 0} className="w-full h-12 text-base font-semibold shadow-lg">
        <Shield className="mr-2 h-5 w-5" /> Get Policy Recommendation
      </Button>
    </div>
  )
}

// ---- TELEMEDICAL VOICE STEP ----
function TelemedicalVoiceStep({ onComplete, transcript, setTranscript }: {
  onComplete: () => void
  transcript: string[]
  setTranscript: React.Dispatch<React.SetStateAction<string[]>>
}) {
  const [voiceStatus, setVoiceStatus] = useState<'idle' | 'connecting' | 'active' | 'ended'>('idle')
  const [elapsedTime, setElapsedTime] = useState(0)
  const [isMuted, setIsMuted] = useState(false)
  const [transcriptOpen, setTranscriptOpen] = useState(false)

  const wsRef = useRef<WebSocket | null>(null)
  const audioContextRef = useRef<AudioContext | null>(null)
  const micContextRef = useRef<AudioContext | null>(null)
  const processorRef = useRef<ScriptProcessorNode | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const nextPlayTimeRef = useRef(0)
  const sampleRateRef = useRef(24000)
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const isMutedRef = useRef(false)

  useEffect(() => {
    isMutedRef.current = isMuted
  }, [isMuted])

  const startVoiceSession = async () => {
    setVoiceStatus('connecting')
    setTranscript([])
    setElapsedTime(0)

    try {
      const res = await fetch('https://voice-sip.studio.lyzr.ai/session/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ agentId: VOICE_AGENT_ID }),
      })
      const data = await res.json()
      sampleRateRef.current = data.audioConfig?.sampleRate || 24000

      const ws = new WebSocket(data.wsUrl)
      wsRef.current = ws

      const audioCtx = new AudioContext({ sampleRate: sampleRateRef.current })
      audioContextRef.current = audioCtx
      nextPlayTimeRef.current = audioCtx.currentTime

      ws.onopen = async () => {
        setVoiceStatus('active')
        timerRef.current = setInterval(() => { setElapsedTime(prev => prev + 1) }, 1000)

        try {
          const stream = await navigator.mediaDevices.getUserMedia({
            audio: { sampleRate: sampleRateRef.current, channelCount: 1, echoCancellation: true, noiseSuppression: true },
          })
          streamRef.current = stream

          const micCtx = new AudioContext({ sampleRate: sampleRateRef.current })
          micContextRef.current = micCtx
          const source = micCtx.createMediaStreamSource(stream)
          const processor = micCtx.createScriptProcessor(4096, 1, 1)
          processorRef.current = processor

          const micSilentGain = micCtx.createGain()
          micSilentGain.gain.value = 0
          micSilentGain.connect(micCtx.destination)

          source.connect(processor)
          processor.connect(micSilentGain)

          processor.onaudioprocess = (e) => {
            if (isMutedRef.current || !wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) return
            const inputData = e.inputBuffer.getChannelData(0)
            const pcm16 = new Int16Array(inputData.length)
            for (let i = 0; i < inputData.length; i++) {
              const s = Math.max(-1, Math.min(1, inputData[i]))
              pcm16[i] = s < 0 ? s * 0x8000 : s * 0x7fff
            }
            const base64 = btoa(String.fromCharCode(...new Uint8Array(pcm16.buffer)))
            wsRef.current.send(JSON.stringify({ type: 'audio', audio: base64, sampleRate: sampleRateRef.current }))
          }
        } catch {
          setVoiceStatus('ended')
        }
      }

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data)

          if (msg.type === 'audio' && msg.audio && audioContextRef.current) {
            const binaryStr = atob(msg.audio)
            const bytes = new Uint8Array(binaryStr.length)
            for (let i = 0; i < binaryStr.length; i++) bytes[i] = binaryStr.charCodeAt(i)
            const pcm16 = new Int16Array(bytes.buffer)
            const float32 = new Float32Array(pcm16.length)
            for (let i = 0; i < pcm16.length; i++) float32[i] = pcm16[i] / 0x8000

            const buffer = audioContextRef.current.createBuffer(1, float32.length, sampleRateRef.current)
            buffer.getChannelData(0).set(float32)
            const sourceNode = audioContextRef.current.createBufferSource()
            sourceNode.buffer = buffer
            sourceNode.connect(audioContextRef.current.destination)

            const now = audioContextRef.current.currentTime
            const startTime = Math.max(now, nextPlayTimeRef.current)
            sourceNode.start(startTime)
            nextPlayTimeRef.current = startTime + buffer.duration
          }

          if (msg.type === 'transcript') {
            const text = msg.text || msg.transcript || ''
            if (text) setTranscript(prev => [...prev, text])
          }
        } catch { /* ignore parse errors */ }
      }

      ws.onerror = () => { setVoiceStatus('ended') }
      ws.onclose = () => {
        setVoiceStatus('ended')
        if (timerRef.current) clearInterval(timerRef.current)
      }
    } catch {
      setVoiceStatus('idle')
    }
  }

  const endVoiceSession = () => {
    if (wsRef.current) wsRef.current.close()
    if (streamRef.current) streamRef.current.getTracks().forEach(t => t.stop())
    if (processorRef.current) processorRef.current.disconnect()
    if (audioContextRef.current) audioContextRef.current.close()
    if (micContextRef.current) micContextRef.current.close()
    if (timerRef.current) clearInterval(timerRef.current)
    nextPlayTimeRef.current = 0
    setVoiceStatus('ended')
  }

  useEffect(() => {
    return () => {
      if (wsRef.current) wsRef.current.close()
      if (streamRef.current) streamRef.current.getTracks().forEach(t => t.stop())
      if (processorRef.current) processorRef.current.disconnect()
      if (audioContextRef.current) audioContextRef.current.close()
      if (micContextRef.current) micContextRef.current.close()
      if (timerRef.current) clearInterval(timerRef.current)
    }
  }, [])

  return (
    <div className="space-y-6">
      {/* Pre-session info */}
      {voiceStatus === 'idle' && (
        <Card className="shadow-md border-border/50">
          <CardHeader>
            <CardTitle className="font-serif text-lg flex items-center gap-2"><Mic className="h-5 w-5 text-primary" /> Telemedical Voice Assessment</CardTitle>
            <CardDescription>Complete a voice-based medical interview with our AI medical assessor.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="p-4 rounded-lg bg-muted/50 border border-border/30 space-y-2">
              <p className="text-sm font-semibold flex items-center gap-2"><Info className="h-4 w-4 text-primary" /> Before You Begin</p>
              <ul className="space-y-1.5 text-sm text-muted-foreground">
                <li className="flex items-center gap-2"><Clock className="h-3.5 w-3.5 text-primary" /> Session typically takes 5-8 minutes</li>
                <li className="flex items-center gap-2"><Mic className="h-3.5 w-3.5 text-primary" /> Ensure you are in a quiet environment</li>
                <li className="flex items-center gap-2"><Check className="h-3.5 w-3.5 text-primary" /> Grant microphone access when prompted</li>
                <li className="flex items-center gap-2"><Check className="h-3.5 w-3.5 text-primary" /> Speak clearly and naturally</li>
              </ul>
            </div>
            <Button onClick={startVoiceSession} className="w-full h-12 text-base font-semibold shadow-lg">
              <Phone className="mr-2 h-5 w-5" /> Start Telemedical Assessment
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Connecting */}
      {voiceStatus === 'connecting' && (
        <Card className="shadow-md border-border/50">
          <CardContent className="py-12 text-center space-y-4">
            <Loader2 className="h-12 w-12 animate-spin mx-auto text-primary" />
            <p className="text-base font-semibold">Connecting to Medical Assessor...</p>
            <p className="text-sm text-muted-foreground">Please allow microphone access when prompted</p>
          </CardContent>
        </Card>
      )}

      {/* Active Session */}
      {voiceStatus === 'active' && (
        <Card className="shadow-lg border-primary/30">
          <CardContent className="py-8 space-y-6">
            {/* Timer and Status */}
            <div className="text-center space-y-3">
              <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-green-100 text-green-700 border border-green-300">
                <div className="h-2 w-2 rounded-full bg-green-500 animate-pulse" />
                <span className="text-sm font-medium">Session Active</span>
              </div>
              <p className="text-3xl font-mono font-bold text-foreground">{formatTime(elapsedTime)}</p>
            </div>

            {/* Waveform visualization */}
            <div className="flex items-center justify-center gap-1 h-16">
              {Array.from({ length: 20 }).map((_, i) => (
                <div key={i} className="w-1 bg-primary/70 rounded-full animate-pulse" style={{ height: `${Math.random() * 40 + 10}px`, animationDelay: `${i * 0.1}s`, animationDuration: `${0.5 + Math.random() * 0.5}s` }} />
              ))}
            </div>

            {/* Controls */}
            <div className="flex items-center justify-center gap-4">
              <Button variant={isMuted ? 'destructive' : 'secondary'} size="lg" onClick={() => setIsMuted(prev => !prev)} className="rounded-full w-14 h-14 p-0">
                {isMuted ? <MicOff className="h-6 w-6" /> : <Mic className="h-6 w-6" />}
              </Button>
              <Button variant="destructive" size="lg" onClick={endVoiceSession} className="rounded-full w-14 h-14 p-0">
                <PhoneOff className="h-6 w-6" />
              </Button>
            </div>
            <div className="flex items-center justify-center gap-6 text-xs text-muted-foreground">
              <span>{isMuted ? 'Muted' : 'Microphone On'}</span>
              <span>End Session</span>
            </div>

            {/* Live transcript */}
            {transcript.length > 0 && (
              <div className="mt-4 p-4 rounded-lg bg-muted/50 border border-border/30 max-h-40 overflow-y-auto">
                <p className="text-xs font-semibold text-muted-foreground mb-2">Live Transcript</p>
                {transcript.map((t, i) => (
                  <p key={i} className="text-sm text-foreground leading-relaxed">{t}</p>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Session Ended */}
      {voiceStatus === 'ended' && (
        <div className="space-y-4">
          <Card className="shadow-md border-green-300 bg-green-50/30">
            <CardContent className="py-6 text-center space-y-3">
              <CheckCircle2 className="h-12 w-12 text-green-500 mx-auto" />
              <p className="text-base font-semibold">Assessment Complete</p>
              <p className="text-sm text-muted-foreground">Duration: {formatTime(elapsedTime)}</p>
            </CardContent>
          </Card>

          {transcript.length > 0 && (
            <Collapsible open={transcriptOpen} onOpenChange={setTranscriptOpen}>
              <Card className="shadow-md border-border/50">
                <CollapsibleTrigger asChild>
                  <button className="w-full flex items-center justify-between p-4">
                    <span className="text-sm font-semibold flex items-center gap-2"><FileText className="h-4 w-4 text-primary" /> Session Transcript ({transcript.length} entries)</span>
                    {transcriptOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                  </button>
                </CollapsibleTrigger>
                <CollapsibleContent>
                  <div className="px-4 pb-4">
                    <ScrollArea className="h-48">
                      <div className="space-y-2">
                        {transcript.map((t, i) => (
                          <p key={i} className="text-sm text-foreground leading-relaxed p-2 rounded bg-muted/30">{t}</p>
                        ))}
                      </div>
                    </ScrollArea>
                  </div>
                </CollapsibleContent>
              </Card>
            </Collapsible>
          )}

          <Button onClick={onComplete} className="w-full h-12 text-base font-semibold shadow-lg">
            <Shield className="mr-2 h-5 w-5" /> Get Policy Recommendation
          </Button>
        </div>
      )}
    </div>
  )
}

// ---- POLICY RESULT DISPLAY ----
function PolicyResultDisplay({ result }: { result: PolicyResult }) {
  const exclusions = Array.isArray(result.exclusions) ? result.exclusions : []
  const wellness = Array.isArray(result.wellness_suggestions) ? result.wellness_suggestions : []
  const [wellnessOpen, setWellnessOpen] = useState(false)
  const [summaryOpen, setSummaryOpen] = useState(false)

  return (
    <div className="space-y-6">
      {/* Coverage Tier Hero */}
      <Card className="shadow-lg border-border/50 overflow-hidden">
        <div className="bg-gradient-to-r from-primary/10 via-primary/5 to-transparent p-6">
          <div className="flex items-center justify-between mb-4">
            <Badge className={`${getTierColor(result.coverage_tier || '')} text-sm px-3 py-1`}>{result.coverage_tier || 'Standard'} Tier</Badge>
            <Badge className={getRiskColor(result.risk_level || '')}>{(result.risk_level || 'Unknown').charAt(0).toUpperCase() + (result.risk_level || 'Unknown').slice(1)} Risk</Badge>
          </div>
          <p className="text-3xl font-serif font-bold text-foreground">{result.recommended_policy_amount || 'N/A'}</p>
          <p className="text-sm text-muted-foreground mt-1">Recommended Coverage Amount</p>
        </div>
      </Card>

      {/* Details Grid */}
      <div className="grid grid-cols-2 gap-4">
        <Card className="shadow-sm">
          <CardContent className="p-4 text-center">
            <p className="text-xs text-muted-foreground mb-1">Annual Premium</p>
            <p className="text-lg font-serif font-bold text-foreground">{result.estimated_annual_premium || 'N/A'}</p>
          </CardContent>
        </Card>
        <Card className="shadow-sm">
          <CardContent className="p-4 text-center">
            <p className="text-xs text-muted-foreground mb-1">Policy Term</p>
            <p className="text-lg font-serif font-bold text-foreground">{result.policy_term || 'N/A'}</p>
          </CardContent>
        </Card>
        <Card className="shadow-sm">
          <CardContent className="p-4 text-center">
            <p className="text-xs text-muted-foreground mb-1">Risk Score</p>
            <p className="text-lg font-serif font-bold text-foreground">{typeof result.risk_score === 'number' ? `${result.risk_score}/100` : 'N/A'}</p>
          </CardContent>
        </Card>
        <Card className="shadow-sm">
          <CardContent className="p-4 text-center">
            <p className="text-xs text-muted-foreground mb-1">Coverage Tier</p>
            <p className="text-lg font-serif font-bold text-foreground">{result.coverage_tier || 'N/A'}</p>
          </CardContent>
        </Card>
      </div>

      {/* Risk Score Bar */}
      {typeof result.risk_score === 'number' && (
        <Card className="shadow-sm">
          <CardContent className="p-4">
            <div className="flex items-center justify-between mb-2">
              <p className="text-sm font-semibold">Risk Assessment Score</p>
              <span className="text-sm font-mono font-bold">{result.risk_score}/100</span>
            </div>
            <Progress value={result.risk_score} className="h-3" />
            <div className="flex justify-between mt-1 text-xs text-muted-foreground">
              <span>Low Risk</span>
              <span>High Risk</span>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Reasoning */}
      {result.reasoning && (
        <Card className="shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="font-serif text-base flex items-center gap-2"><Brain className="h-4 w-4 text-primary" /> Assessment Reasoning</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-sm text-muted-foreground leading-relaxed">{renderMarkdown(result.reasoning)}</div>
          </CardContent>
        </Card>
      )}

      {/* Exclusions */}
      {exclusions.length > 0 && (
        <Card className="shadow-sm border-amber-200/70">
          <CardHeader className="pb-2">
            <CardTitle className="font-serif text-base flex items-center gap-2"><AlertTriangle className="h-4 w-4 text-amber-500" /> Policy Exclusions</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="space-y-2">
              {exclusions.map((ex, i) => (
                <li key={i} className="flex items-start gap-2 text-sm">
                  <X className="h-4 w-4 text-amber-500 mt-0.5 shrink-0" />
                  <span className="text-muted-foreground">{ex}</span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}

      {/* Wellness Suggestions */}
      {wellness.length > 0 && (
        <Collapsible open={wellnessOpen} onOpenChange={setWellnessOpen}>
          <Card className="shadow-sm border-green-200/70">
            <CollapsibleTrigger asChild>
              <button className="w-full flex items-center justify-between p-4">
                <span className="text-base font-serif font-semibold flex items-center gap-2"><Leaf className="h-4 w-4 text-green-600" /> Wellness Suggestions</span>
                {wellnessOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
              </button>
            </CollapsibleTrigger>
            <CollapsibleContent>
              <div className="px-4 pb-4">
                <ul className="space-y-2">
                  {wellness.map((ws, i) => (
                    <li key={i} className="flex items-start gap-2 text-sm">
                      <Star className="h-4 w-4 text-green-500 mt-0.5 shrink-0" />
                      <span className="text-muted-foreground">{ws}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </CollapsibleContent>
          </Card>
        </Collapsible>
      )}

      {/* Health Data Summary */}
      {result.health_data_summary && (
        <Collapsible open={summaryOpen} onOpenChange={setSummaryOpen}>
          <Card className="shadow-sm">
            <CollapsibleTrigger asChild>
              <button className="w-full flex items-center justify-between p-4">
                <span className="text-base font-serif font-semibold flex items-center gap-2"><Activity className="h-4 w-4 text-primary" /> Health Data Summary</span>
                {summaryOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
              </button>
            </CollapsibleTrigger>
            <CollapsibleContent>
              <div className="px-4 pb-4">
                <div className="text-sm text-muted-foreground leading-relaxed">{renderMarkdown(result.health_data_summary)}</div>
              </div>
            </CollapsibleContent>
          </Card>
        </Collapsible>
      )}

      {/* CTAs */}
      <div className="grid grid-cols-2 gap-4">
        <Button className="h-12 font-semibold shadow-md">
          <Shield className="mr-2 h-4 w-4" /> Purchase Policy
        </Button>
        <Button variant="secondary" className="h-12 font-semibold shadow-md">
          <FileText className="mr-2 h-4 w-4" /> Download Summary
        </Button>
      </div>
    </div>
  )
}

// ---- AGENT INFO PANEL ----
function AgentInfoPanel({ activeAgentId }: { activeAgentId: string | null }) {
  return (
    <Card className="shadow-sm border-border/50">
      <CardContent className="p-4">
        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">Powered by AI Agents</p>
        <div className="space-y-2">
          {AGENTS.map(a => (
            <div key={a.id} className={`flex items-center gap-2 p-2 rounded-lg transition-all duration-300 ${activeAgentId === a.id ? 'bg-primary/10 border border-primary/30' : ''}`}>
              <div className={`h-2 w-2 rounded-full shrink-0 ${activeAgentId === a.id ? 'bg-green-500 animate-pulse' : 'bg-muted-foreground/30'}`} />
              <div className="min-w-0">
                <p className="text-xs font-medium truncate">{a.name}</p>
                <p className="text-[10px] text-muted-foreground truncate">{a.purpose}</p>
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  )
}

// ---- MAIN PAGE ----
export default function Page() {
  // Step state: 0 = health intake, 1 = assessment result shown, 2 = medical step, 3 = policy
  const [currentStep, setCurrentStep] = useState(0)
  const [showSample, setShowSample] = useState(false)

  // Form data
  const [formData, setFormData] = useState<HealthFormData>({
    name: '', age: '', gender: '', height: '', weight: '',
    conditions: [], medications: '', smoking: '', alcohol: '', exercise: '', diet: '', stress: '',
  })

  // Agent states
  const [healthLoading, setHealthLoading] = useState(false)
  const [healthError, setHealthError] = useState<string | null>(null)
  const [healthResult, setHealthResult] = useState<HealthAssessmentResult | null>(null)

  const [policyLoading, setPolicyLoading] = useState(false)
  const [policyError, setPolicyError] = useState<string | null>(null)
  const [policyResult, setPolicyResult] = useState<PolicyResult | null>(null)

  const [uploadedAssetIds, setUploadedAssetIds] = useState<string[]>([])
  const [voiceTranscript, setVoiceTranscript] = useState<string[]>([])
  const [activeAgentId, setActiveAgentId] = useState<string | null>(null)
  const [sessionId, setSessionId] = useState<string | null>(null)
  const [showActivityPanel, setShowActivityPanel] = useState(false)

  const agentActivity = useLyzrAgentEvents(sessionId)

  // Sample data toggle
  useEffect(() => {
    if (showSample) {
      setFormData(SAMPLE_FORM_DATA)
      setHealthResult(SAMPLE_HEALTH_RESULT)
      setPolicyResult(SAMPLE_POLICY_RESULT)
      setCurrentStep(0)
    } else {
      setFormData({ name: '', age: '', gender: '', height: '', weight: '', conditions: [], medications: '', smoking: '', alcohol: '', exercise: '', diet: '', stress: '' })
      setHealthResult(null)
      setPolicyResult(null)
      setCurrentStep(0)
      setUploadedAssetIds([])
      setVoiceTranscript([])
    }
  }, [showSample])

  // Health Assessment Call
  const handleHealthAssess = async () => {
    setHealthLoading(true)
    setHealthError(null)
    setActiveAgentId(HEALTH_AGENT_ID)
    agentActivity.setProcessing(true)

    const conditionsText = formData.conditions.length > 0 ? formData.conditions.join(', ') : 'None'
    const message = `Health Assessment Request:\nName: ${formData.name}\nAge: ${formData.age}\nGender: ${formData.gender}\nHeight: ${formData.height}cm\nWeight: ${formData.weight}kg\nPre-existing Conditions: ${conditionsText}\nCurrent Medications: ${formData.medications || 'None'}\nSmoking: ${formData.smoking || 'Not specified'}\nAlcohol: ${formData.alcohol || 'Not specified'}\nExercise: ${formData.exercise || 'Not specified'}\nDiet: ${formData.diet || 'Not specified'}\nStress: ${formData.stress || 'Not specified'}`

    try {
      const result = await callAIAgent(message, HEALTH_AGENT_ID)

      if (result.session_id) setSessionId(result.session_id)

      if (result.success) {
        const parsed = parseAgentResult(result?.response?.result)
        setHealthResult({
          routing_decision: (parsed.routing_decision as string) || 'telemedical',
          reasoning: (parsed.reasoning as string) || '',
          risk_factors: Array.isArray(parsed.risk_factors) ? parsed.risk_factors as string[] : [],
          health_summary: (parsed.health_summary as string) || '',
          bmi: typeof parsed.bmi === 'number' ? parsed.bmi : 0,
          risk_level: (parsed.risk_level as string) || 'unknown',
        })
        setCurrentStep(1)
      } else {
        setHealthError(result.error || 'Failed to assess health profile. Please try again.')
      }
    } catch {
      setHealthError('Network error. Please check your connection and try again.')
    } finally {
      setHealthLoading(false)
      setActiveAgentId(null)
      agentActivity.setProcessing(false)
    }
  }

  // Policy Recommendation Call
  const handlePolicyRecommendation = async () => {
    setPolicyLoading(true)
    setPolicyError(null)
    setActiveAgentId(POLICY_AGENT_ID)
    setCurrentStep(3)
    agentActivity.setProcessing(true)

    const isPhysical = (healthResult?.routing_decision || '').toLowerCase() === 'physical'
    const medicalInfo = isPhysical
      ? `Medical report uploaded (asset IDs: ${uploadedAssetIds.join(', ')})`
      : `Telemedical transcript: ${voiceTranscript.length > 0 ? voiceTranscript.join(' ') : 'Session completed'}`

    const conditionsText = formData.conditions.length > 0 ? formData.conditions.join(', ') : 'None'
    const message = `Policy Recommendation Request:\n\nHealth Intake Data:\nName: ${formData.name}\nAge: ${formData.age}\nGender: ${formData.gender}\nHeight: ${formData.height}cm\nWeight: ${formData.weight}kg\nPre-existing Conditions: ${conditionsText}\nCurrent Medications: ${formData.medications || 'None'}\nSmoking: ${formData.smoking || 'Not specified'}\nAlcohol: ${formData.alcohol || 'Not specified'}\nExercise: ${formData.exercise || 'Not specified'}\nDiet: ${formData.diet || 'Not specified'}\nStress: ${formData.stress || 'Not specified'}\n\nMedical Assessment:\n${medicalInfo}\n\nRouting Decision: ${healthResult?.routing_decision || 'N/A'}\nRisk Level: ${healthResult?.risk_level || 'N/A'}\nBMI: ${healthResult?.bmi || 'N/A'}\nHealth Summary: ${healthResult?.health_summary || 'N/A'}`

    try {
      const result = await callAIAgent(message, POLICY_AGENT_ID)

      if (result.session_id) setSessionId(result.session_id)

      if (result.success) {
        const parsed = parseAgentResult(result?.response?.result)
        setPolicyResult({
          coverage_tier: (parsed.coverage_tier as string) || 'Standard',
          recommended_policy_amount: (parsed.recommended_policy_amount as string) || 'N/A',
          estimated_annual_premium: (parsed.estimated_annual_premium as string) || 'N/A',
          policy_term: (parsed.policy_term as string) || 'N/A',
          risk_score: typeof parsed.risk_score === 'number' ? parsed.risk_score : 0,
          risk_level: (parsed.risk_level as string) || 'unknown',
          exclusions: Array.isArray(parsed.exclusions) ? parsed.exclusions as string[] : [],
          reasoning: (parsed.reasoning as string) || '',
          wellness_suggestions: Array.isArray(parsed.wellness_suggestions) ? parsed.wellness_suggestions as string[] : [],
          health_data_summary: (parsed.health_data_summary as string) || '',
        })
      } else {
        setPolicyError(result.error || 'Failed to generate policy recommendation. Please try again.')
      }
    } catch {
      setPolicyError('Network error. Please check your connection and try again.')
    } finally {
      setPolicyLoading(false)
      setActiveAgentId(null)
      agentActivity.setProcessing(false)
    }
  }

  const handleContinueFromResult = () => {
    setCurrentStep(2)
  }

  const isPhysical = (healthResult?.routing_decision || '').toLowerCase() === 'physical'

  const stepperSteps = [
    { label: 'Health Intake', icon: <Heart className="h-4 w-4" /> },
    { label: 'Medical Assessment', icon: <Stethoscope className="h-4 w-4" /> },
    { label: 'Policy Recommendation', icon: <Shield className="h-4 w-4" /> },
  ]

  const stepperValue = currentStep <= 1 ? 0 : currentStep === 2 ? 1 : 2

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="sticky top-0 z-50 bg-card/95 backdrop-blur-sm border-b border-border/50 shadow-sm">
        <div className="max-w-5xl mx-auto px-4 py-3">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg bg-primary flex items-center justify-center">
                <Shield className="h-5 w-5 text-primary-foreground" />
              </div>
              <div>
                <h1 className="font-serif text-xl font-bold text-foreground tracking-tight">InsureAssess</h1>
                <p className="text-[10px] text-muted-foreground uppercase tracking-widest">Intelligent Underwriting</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2">
                <Label htmlFor="sample-toggle" className="text-xs text-muted-foreground">Sample Data</Label>
                <Switch id="sample-toggle" checked={showSample} onCheckedChange={setShowSample} />
              </div>
              <Button variant="outline" size="sm" onClick={() => setShowActivityPanel(prev => !prev)} className="text-xs">
                <Activity className="h-3.5 w-3.5 mr-1" /> Activity
              </Button>
            </div>
          </div>
          <Stepper currentStep={stepperValue} steps={stepperSteps} />
        </div>
      </header>

      {/* Main Content */}
      <div className="max-w-5xl mx-auto px-4 py-6 flex gap-6">
        {/* Content Area */}
        <div className={`flex-1 ${showActivityPanel ? 'max-w-[720px]' : 'max-w-[720px] mx-auto'}`}>
          {/* Step 0/1: Health Intake + Result */}
          {currentStep <= 1 && (
            <div className="space-y-0">
              <HealthIntakeForm formData={formData} setFormData={setFormData} onSubmit={handleHealthAssess} loading={healthLoading} error={healthError} />
              {healthResult && currentStep === 1 && (
                <HealthResultCard result={healthResult} onContinue={handleContinueFromResult} />
              )}
            </div>
          )}

          {/* Step 2: Medical Assessment */}
          {currentStep === 2 && (
            <div>
              {isPhysical ? (
                <PhysicalUploadStep onComplete={handlePolicyRecommendation} uploadedAssetIds={uploadedAssetIds} setUploadedAssetIds={setUploadedAssetIds} />
              ) : (
                <TelemedicalVoiceStep onComplete={handlePolicyRecommendation} transcript={voiceTranscript} setTranscript={setVoiceTranscript} />
              )}
            </div>
          )}

          {/* Step 3: Policy Recommendation */}
          {currentStep === 3 && (
            <div>
              {policyLoading && (
                <Card className="shadow-md">
                  <CardContent className="py-16 text-center space-y-4">
                    <Loader2 className="h-12 w-12 animate-spin mx-auto text-primary" />
                    <p className="text-base font-semibold">Analyzing Your Profile...</p>
                    <p className="text-sm text-muted-foreground">Our AI is reviewing all your health data to generate a personalized recommendation</p>
                    <div className="flex justify-center gap-2">
                      {Array.from({ length: 3 }).map((_, i) => (
                        <div key={i} className="h-2 w-2 rounded-full bg-primary animate-bounce" style={{ animationDelay: `${i * 0.15}s` }} />
                      ))}
                    </div>
                  </CardContent>
                </Card>
              )}

              {policyError && (
                <Card className="shadow-md border-red-200">
                  <CardContent className="py-8 text-center space-y-4">
                    <AlertTriangle className="h-12 w-12 text-red-400 mx-auto" />
                    <p className="text-base font-semibold text-red-700">Recommendation Failed</p>
                    <p className="text-sm text-red-600">{policyError}</p>
                    <Button variant="outline" onClick={handlePolicyRecommendation}>Try Again</Button>
                  </CardContent>
                </Card>
              )}

              {policyResult && !policyLoading && (
                <PolicyResultDisplay result={policyResult} />
              )}
            </div>
          )}

          {/* Agent Info at bottom */}
          <div className="mt-8">
            <AgentInfoPanel activeAgentId={activeAgentId} />
          </div>
        </div>

        {/* Activity Panel */}
        {showActivityPanel && (
          <div className="w-80 shrink-0 hidden lg:block">
            <div className="sticky top-32">
              <AgentActivityPanel
                isConnected={agentActivity.isConnected}
                events={agentActivity.events}
                thinkingEvents={agentActivity.thinkingEvents}
                lastThinkingMessage={agentActivity.lastThinkingMessage}
                activeAgentId={agentActivity.activeAgentId}
                activeAgentName={agentActivity.activeAgentName}
                isProcessing={agentActivity.isProcessing}
                className="h-[calc(100vh-160px)]"
              />
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
