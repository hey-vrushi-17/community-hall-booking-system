'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  Sparkles,
  Users,
  MapPin,
  Calendar,
  Clock,
  CheckCircle2,
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Info,
} from 'lucide-react';
import type { HallRecommendationResult } from '@/lib/services/hall-recommendation-service';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Alert } from '@/components/ui/alert';

interface HallRecommenderProps {
  availableAmenities: string[];
  availableNeighborhoods: string[];
}

export function HallRecommender({
  availableAmenities,
  availableNeighborhoods,
}: HallRecommenderProps) {
  const [expanded, setExpanded] = React.useState(false);
  const [expectedAttendance, setExpectedAttendance] = React.useState('');
  const [date, setDate] = React.useState('');
  const [startTime, setStartTime] = React.useState('');
  const [endTime, setEndTime] = React.useState('');
  const [preferredLocation, setPreferredLocation] = React.useState('');
  const [budgetInr, setBudgetInr] = React.useState('');
  const [requiredAmenities, setRequiredAmenities] = React.useState<string[]>([]);

  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [result, setResult] = React.useState<HallRecommendationResult | null>(null);

  const toggleAmenity = (amenity: string) => {
    setRequiredAmenities((prev) =>
      prev.includes(amenity) ? prev.filter((a) => a !== amenity) : [...prev, amenity]
    );
  };

  const handleRecommend = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const payload: Record<string, unknown> = {};
      if (expectedAttendance.trim()) payload.expectedAttendance = Number(expectedAttendance);
      if (date.trim()) payload.date = date.trim();
      if (startTime.trim()) payload.startTime = startTime.trim();
      if (endTime.trim()) payload.endTime = endTime.trim();
      if (preferredLocation.trim()) payload.preferredLocation = preferredLocation.trim();
      if (budgetInr.trim()) payload.budgetInr = Number(budgetInr);
      if (requiredAmenities.length > 0) payload.requiredAmenities = requiredAmenities;

      const res = await fetch('/api/recommendations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error || 'Unable to generate recommendations.');
        return;
      }
      setResult(data as HallRecommendationResult);
    } catch {
      setError('Network error while computing hall recommendations.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <section
      id="hall-recommender"
      className="civic-card bg-white border border-[#E5DFD5] overflow-hidden"
    >
      <div className="p-4 sm:p-5 bg-[#FBF9F5] border-b border-[#E5DFD5] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#1A3B2B]">
            <Sparkles className="w-3.5 h-3.5 text-[#C85A32]" />
            <span>Smart Venue Finder</span>
          </div>
          <h2 className="text-base sm:text-lg font-bold text-[#1C1917]">
            Find Recommended Halls for Your Event
          </h2>
          <p className="text-xs text-[#615B52]">
            Enter attendance, date, time, amenities, location, and optional budget to rank halls using live Supabase availability and a transparent 100-point score.
          </p>
        </div>

        <Button
          type="button"
          variant={expanded ? 'outline' : 'primary'}
          size="sm"
          onClick={() => setExpanded((prev) => !prev)}
          className="text-xs gap-1.5 shrink-0"
        >
          <span>{expanded ? 'Hide Recommender' : 'Get Recommendations'}</span>
          {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </Button>
      </div>

      {expanded && (
        <div className="p-5 space-y-6">
          <form onSubmit={handleRecommend} className="space-y-4 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              <div>
                <label className="block font-semibold text-[#1C1917] mb-1">
                  Expected Attendance
                </label>
                <input
                  type="number"
                  min={1}
                  max={10000}
                  value={expectedAttendance}
                  onChange={(e) => setExpectedAttendance(e.target.value)}
                  placeholder="e.g., 150 guests"
                  className="w-full h-9 px-3 rounded-md border border-[#D8CBB8] bg-[#FBF9F5]"
                />
              </div>

              <div>
                <label className="block font-semibold text-[#1C1917] mb-1">
                  Preferred Date
                </label>
                <input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full h-9 px-3 rounded-md border border-[#D8CBB8] bg-[#FBF9F5]"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-semibold text-[#1C1917] mb-1">Start Time</label>
                  <input
                    type="time"
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                    className="w-full h-9 px-2.5 rounded-md border border-[#D8CBB8] bg-[#FBF9F5]"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#1C1917] mb-1">End Time</label>
                  <input
                    type="time"
                    value={endTime}
                    onChange={(e) => setEndTime(e.target.value)}
                    className="w-full h-9 px-2.5 rounded-md border border-[#D8CBB8] bg-[#FBF9F5]"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-[#1C1917] mb-1">
                  Preferred Location / District
                </label>
                <input
                  list="recommender-locations"
                  type="text"
                  value={preferredLocation}
                  onChange={(e) => setPreferredLocation(e.target.value)}
                  placeholder="e.g., Bengaluru, Mysuru, Mangaluru"
                  className="w-full h-9 px-3 rounded-md border border-[#D8CBB8] bg-[#FBF9F5]"
                />
                <datalist id="recommender-locations">
                  {availableNeighborhoods.map((n) => (
                    <option key={n} value={n} />
                  ))}
                </datalist>
              </div>

              <div>
                <label className="block font-semibold text-[#1C1917] mb-1">
                  Max Budget (INR, optional)
                </label>
                <input
                  type="number"
                  min={0}
                  value={budgetInr}
                  onChange={(e) => setBudgetInr(e.target.value)}
                  placeholder="e.g., 15000"
                  className="w-full h-9 px-3 rounded-md border border-[#D8CBB8] bg-[#FBF9F5]"
                />
              </div>
            </div>

            {availableAmenities.length > 0 && (
              <div>
                <span className="block font-semibold text-[#1C1917] mb-1.5">
                  Required Amenities (optional)
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {availableAmenities.slice(0, 12).map((amenity) => {
                    const selected = requiredAmenities.includes(amenity);
                    return (
                      <button
                        key={amenity}
                        type="button"
                        onClick={() => toggleAmenity(amenity)}
                        className={`px-2.5 py-1 rounded-md border text-[11px] font-medium transition-colors ${
                          selected
                            ? 'bg-[#1A3B2B] text-white border-[#1A3B2B]'
                            : 'bg-[#FBF9F5] text-[#47433E] border-[#E5DFD5] hover:bg-[#EFECE6]'
                        }`}
                      >
                        {amenity}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="flex items-center justify-between pt-2 border-t border-[#E5DFD5]">
              <span className="text-[11px] text-[#615B52] flex items-center gap-1">
                <Info className="w-3.5 h-3.5 text-[#18283E]" />
                Scoring: Availability (35) + Capacity (25) + Amenities (20) + Location (10) + Budget (10)
              </span>
              <Button
                type="submit"
                size="sm"
                disabled={loading}
                className="bg-[#1A3B2B] hover:bg-[#132B20] text-white text-xs"
              >
                {loading ? 'Evaluating Halls...' : 'Find Recommended Halls'}
              </Button>
            </div>
          </form>

          {error && <Alert variant="error">{error}</Alert>}

          {result && (
            <div className="space-y-4">
              {result.missingPrompt && (
                <Alert variant="warning" title="Additional Details Needed for Exact Slot Verification">
                  {result.missingPrompt}
                </Alert>
              )}

              {result.recommendations.length === 0 ? (
                <div className="p-8 text-center rounded-lg bg-[#FBF9F5] border border-[#E5DFD5] text-xs text-[#615B52]">
                  No halls matched all of your criteria with live availability. Try adjusting your guest count, date/time, or budget.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {result.recommendations.map((rec) => (
                    <div
                      key={rec.hall.id}
                      className="p-4 rounded-lg border border-[#E5DFD5] bg-[#FBF9F5] space-y-3 flex flex-col justify-between"
                    >
                      <div className="space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <h3 className="text-sm font-bold text-[#1C1917]">{rec.hall.name}</h3>
                            <p className="text-[11px] text-[#615B52] flex items-center gap-1.5 mt-0.5">
                              <MapPin className="w-3 h-3 text-[#C85A32]" />
                              <span>{rec.hall.location}</span>
                              <span>&bull;</span>
                              <Users className="w-3 h-3 text-[#1A3B2B]" />
                              <span>{rec.hall.capacity} capacity</span>
                            </p>
                          </div>
                          <Badge variant="success" className="text-[11px] shrink-0">
                            {rec.score}/100 Match
                          </Badge>
                        </div>

                        <div className="p-2 rounded bg-white border border-[#E5DFD5] text-[11px] flex flex-wrap items-center justify-between gap-2">
                          <span className="font-semibold text-[#1A3B2B] flex items-center gap-1">
                            {rec.availabilityStatus === 'AVAILABLE' ? (
                              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                            ) : (
                              <Calendar className="w-3.5 h-3.5 shrink-0 text-[#18283E]" />
                            )}
                            {rec.availabilityLabel}
                          </span>
                          {rec.estimatedCost && (
                            <span className="font-bold text-[#18283E]">
                              Est. ₹{rec.estimatedCost.totalAmount.toLocaleString('en-IN')}
                            </span>
                          )}
                        </div>

                        <ul className="space-y-1 text-[11px] text-[#47433E]">
                          {rec.reasons.map((reason) => (
                            <li key={reason} className="flex items-start gap-1.5">
                              <Clock className="w-3 h-3 text-[#1A3B2B] shrink-0 mt-0.5" />
                              <span>{reason}</span>
                            </li>
                          ))}
                        </ul>

                        <div className="flex flex-wrap gap-1.5 pt-1 text-[10px] text-[#615B52]">
                          <span className="px-1.5 py-0.5 rounded bg-white border border-[#E5DFD5]">
                            Avail {rec.scoreBreakdown.availability}/35
                          </span>
                          <span className="px-1.5 py-0.5 rounded bg-white border border-[#E5DFD5]">
                            Cap {rec.scoreBreakdown.capacity}/25
                          </span>
                          <span className="px-1.5 py-0.5 rounded bg-white border border-[#E5DFD5]">
                            Amenities {rec.scoreBreakdown.amenities}/20
                          </span>
                          <span className="px-1.5 py-0.5 rounded bg-white border border-[#E5DFD5]">
                            Loc {rec.scoreBreakdown.location}/10
                          </span>
                          <span className="px-1.5 py-0.5 rounded bg-white border border-[#E5DFD5]">
                            Budget {rec.scoreBreakdown.budget}/10
                          </span>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#E5DFD5]">
                        <Link href={rec.viewHallHref}>
                          <Button variant="outline" size="sm" className="text-xs gap-1">
                            <span>View Hall</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </Button>
                        </Link>
                        <Link href={rec.requestBookingHref}>
                          <Button
                            size="sm"
                            className="bg-[#1A3B2B] hover:bg-[#132B20] text-white text-xs"
                          >
                            Request Booking
                          </Button>
                        </Link>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
