import { useState, useEffect, useRef } from 'react';
import {
  IonPage,
  IonHeader,
  IonToolbar,
  IonTitle,
  IonContent,
  IonButton,
  IonIcon,
  IonSpinner,
  IonRefresher,
  IonRefresherContent,
} from '@ionic/react';
import {
  sparkles,
  send,
  trendingUp,
  checkmarkCircle,
  warning,
} from 'ionicons/icons';
import { useAuthStore } from '../store/authStore';
import { generateWeeklySummary, askCoach, detectPlateaus } from '../services/aiCoach';
import type { CoachingSummary, PlateauWarning } from '../types';

// ============================================
// AI COACH PAGE - Personal Training Assistant
// ============================================

interface ChatMessage {
  id: string;
  role: 'user' | 'coach';
  content: string;
  timestamp: Date;
}

const CoachPage: React.FC = () => {
  const { user } = useAuthStore();
  const chatEndRef = useRef<HTMLDivElement>(null);

  const [summary, setSummary] = useState<CoachingSummary | null>(null);
  const [plateaus, setPlateaus] = useState<PlateauWarning[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: '1',
      role: 'coach',
      content: "Hey! I'm your AI Coach. Ask me anything about training, nutrition, or recovery. I've analyzed your workout history to give you personalized advice!",
      timestamp: new Date(),
    },
  ]);
  const [inputValue, setInputValue] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isSummaryLoading, setIsSummaryLoading] = useState(true);

  useEffect(() => {
    if (user?.id) {
      loadCoachData();
    }
  }, [user?.id]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const loadCoachData = async () => {
    if (!user?.id) return;

    setIsSummaryLoading(true);

    try {
      const [summaryResult, plateauResult] = await Promise.all([
        generateWeeklySummary(user.id),
        detectPlateaus(user.id),
      ]);

      setSummary(summaryResult);
      setPlateaus(plateauResult);
    } catch (error) {
      console.error('Failed to load coach data:', error);
    } finally {
      setIsSummaryLoading(false);
    }
  };

  const handleRefresh = async (event: CustomEvent) => {
    await loadCoachData();
    event.detail.complete();
  };

  const handleSend = async () => {
    if (!inputValue.trim() || !user?.id || isLoading) return;

    const userMessage: ChatMessage = {
      id: Date.now().toString(),
      role: 'user',
      content: inputValue.trim(),
      timestamp: new Date(),
    };

    setMessages((prev) => [...prev, userMessage]);
    setInputValue('');
    setIsLoading(true);

    try {
      const response = await askCoach(user.id, userMessage.content);

      const coachMessage: ChatMessage = {
        id: (Date.now() + 1).toString(),
        role: 'coach',
        content: response,
        timestamp: new Date(),
      };

      setMessages((prev) => [...prev, coachMessage]);
    } catch {
      const errorMessage: ChatMessage = {
        id: (Date.now() + 1).toString(),
        role: 'coach',
        content: "Sorry, I'm having trouble connecting right now. Please try again in a moment.",
        timestamp: new Date(),
      };

      setMessages((prev) => [...prev, errorMessage]);
    } finally {
      setIsLoading(false);
    }
  };

  const quickQuestions = [
    'How can I break through my bench press plateau?',
    'What should I eat before a workout?',
    'How many rest days should I take?',
    "Why aren't my arms growing?",
  ];

  return (
    <IonPage>
      <IonHeader>
        <IonToolbar>
          <IonTitle>AI Coach</IonTitle>
        </IonToolbar>
      </IonHeader>

      <IonContent>
        <IonRefresher slot="fixed" onIonRefresh={handleRefresh}>
          <IonRefresherContent />
        </IonRefresher>

        <div className="flex flex-col min-h-full">
          {/* Weekly Summary Card */}
          <div className="p-4">
            {isSummaryLoading ? (
              <div className="gradient-primary rounded-2xl p-6 text-white">
                <div className="flex items-center gap-3 mb-4">
                  <IonSpinner name="crescent" />
                  <span>Analyzing your workouts...</span>
                </div>
              </div>
            ) : summary ? (
              <div className="gradient-primary rounded-2xl p-6 text-white shadow-ios-lg">
                <div className="flex items-center gap-2 mb-4">
                  <IonIcon icon={sparkles} className="text-2xl" />
                  <h2 className="text-lg font-bold">Weekly Summary</h2>
                </div>

                <p className="text-white/90 mb-4 leading-relaxed">
                  {summary.summary}
                </p>

                {/* Highlights */}
                {summary.highlights.length > 0 && (
                  <div className="mb-4">
                    <h3 className="text-sm font-semibold opacity-80 mb-2">Highlights</h3>
                    <div className="space-y-2">
                      {summary.highlights.map((highlight, i) => (
                        <div key={i} className="flex items-start gap-2">
                          <IonIcon icon={checkmarkCircle} className="text-green-300 mt-0.5" />
                          <span className="text-sm">{highlight}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Areas to Improve */}
                {summary.areas_to_improve.length > 0 && (
                  <div className="mb-4">
                    <h3 className="text-sm font-semibold opacity-80 mb-2">Focus Areas</h3>
                    <div className="space-y-2">
                      {summary.areas_to_improve.map((area, i) => (
                        <div key={i} className="flex items-start gap-2">
                          <IonIcon icon={trendingUp} className="text-yellow-300 mt-0.5" />
                          <span className="text-sm">{area}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Next Week Focus */}
                {summary.next_week_focus && (
                  <div className="bg-white/20 rounded-xl p-3 mt-4">
                    <h3 className="text-sm font-semibold mb-1">Next Week's Goal</h3>
                    <p className="text-sm opacity-90">{summary.next_week_focus}</p>
                  </div>
                )}
              </div>
            ) : (
              <div className="bg-gray-100 rounded-2xl p-6 text-center">
                <div className="text-4xl mb-3">📊</div>
                <h3 className="font-semibold text-gray-900 mb-1">
                  No Data Yet
                </h3>
                <p className="text-gray-500 text-sm">
                  Complete some workouts to get your personalized weekly summary
                </p>
              </div>
            )}
          </div>

          {/* Plateau Warnings */}
          {plateaus.length > 0 && (
            <div className="px-4 mb-4">
              <h3 className="text-sm font-semibold text-gray-700 mb-2">
                Plateau Alerts
              </h3>
              <div className="space-y-2">
                {plateaus.map((plateau, i) => (
                  <div
                    key={i}
                    className="bg-orange-50 border border-orange-200 rounded-xl p-3"
                  >
                    <div className="flex items-start gap-2">
                      <IonIcon icon={warning} className="text-orange-500 text-xl mt-0.5" />
                      <div>
                        <h4 className="font-semibold text-orange-800">
                          {plateau.exercise_name}
                        </h4>
                        <p className="text-sm text-orange-700">
                          {plateau.details}
                        </p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Chat Section */}
          <div className="flex-1 px-4">
            <h3 className="text-sm font-semibold text-gray-700 mb-3">
              Ask Your Coach
            </h3>

            {/* Quick Questions */}
            <div className="flex flex-wrap gap-2 mb-4">
              {quickQuestions.map((question) => (
                <button
                  key={question}
                  onClick={() => setInputValue(question)}
                  className="bg-blue-50 text-blue-600 text-xs px-3 py-1.5 rounded-full"
                >
                  {question}
                </button>
              ))}
            </div>

            {/* Messages */}
            <div className="space-y-4 mb-4">
              {messages.map((message) => (
                <div
                  key={message.id}
                  className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[85%] rounded-2xl px-4 py-3 ${
                      message.role === 'user'
                        ? 'bg-blue-500 text-white rounded-br-sm'
                        : 'bg-gray-100 text-gray-900 rounded-bl-sm'
                    }`}
                  >
                    {message.role === 'coach' && (
                      <div className="flex items-center gap-2 mb-1">
                        <div className="w-5 h-5 bg-gradient-to-r from-blue-500 to-purple-500 rounded-full flex items-center justify-center">
                          <IonIcon icon={sparkles} className="text-white text-xs" />
                        </div>
                        <span className="text-xs font-medium text-gray-500">
                          AI Coach
                        </span>
                      </div>
                    )}
                    <p className="text-sm leading-relaxed">{message.content}</p>
                  </div>
                </div>
              ))}

              {isLoading && (
                <div className="flex justify-start">
                  <div className="bg-gray-100 rounded-2xl rounded-bl-sm px-4 py-3">
                    <div className="flex items-center gap-2">
                      <IonSpinner name="dots" />
                      <span className="text-sm text-gray-500">Thinking...</span>
                    </div>
                  </div>
                </div>
              )}

              <div ref={chatEndRef} />
            </div>
          </div>

          {/* Input Area */}
          <div className="sticky bottom-0 bg-white border-t border-gray-100 p-4 safe-area-bottom">
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                onKeyPress={(e) => e.key === 'Enter' && handleSend()}
                placeholder="Ask your coach anything..."
                className="flex-1 ios-input"
                disabled={isLoading}
              />
              <IonButton
                onClick={handleSend}
                disabled={!inputValue.trim() || isLoading}
                style={{ '--border-radius': '50%', width: '44px', height: '44px' }}
              >
                <IonIcon icon={send} slot="icon-only" />
              </IonButton>
            </div>
          </div>
        </div>
      </IonContent>
    </IonPage>
  );
};

export default CoachPage;
