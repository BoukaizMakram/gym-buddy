import React, { useState, useEffect } from 'react';
import { IonModal, IonContent } from '@ionic/react';
import { PurchasesPackage } from '@revenuecat/purchases-capacitor';
import { getOfferings, purchasePackage, restorePurchases } from '../lib/revenuecat';
import CountdownCircle from './CountdownCircle';
import './Paywall.css';

interface PaywallProps {
  isOpen: boolean;
  onClose: () => void;
  onSubscribed: () => void;
  onError?: (message: string) => void;
}

type PlanType = 'monthly' | 'yearly' | 'lifetime';

interface Review {
  text: string;
  author: string;
  rating: number;
}

const reviews: Review[] = [
  {
    text: "Other gym apps are way too complicated. Here, I added my workout in like 30 seconds, no stress. It tracks my progress and even plans my next workouts, but chill. Exactly what I needed.",
    author: "Mike R.",
    rating: 5,
  },
  {
    text: "I love RepLap! Other gym apps are too complicated. This one tracks my progress and even plans my next workouts. Simple, easy to use.",
    author: "Sarah K.",
    rating: 5,
  },
  {
    text: "Finally an app that doesn't overwhelm me with features. Just track workouts, see progress, done. The AI coach is actually helpful too!",
    author: "James T.",
    rating: 5,
  },
];

const faqs = [
  {
    question: "Can I cancel anytime?",
    answer: "Yes! You can cancel your subscription at any time through your App Store or Google Play settings. Your Pro features will remain active until the end of your billing period.",
  },
  {
    question: "Is there a free trial?",
    answer: "Yes, new users get a 7-day free trial on the yearly plan. You won't be charged until the trial ends.",
  },
  {
    question: "What payment methods do you accept?",
    answer: "We accept all payment methods supported by the App Store and Google Play, including credit cards, debit cards, and carrier billing.",
  },
];

const Paywall: React.FC<PaywallProps> = ({ isOpen, onClose, onSubscribed, onError }) => {
  const [selectedPlan, setSelectedPlan] = useState<PlanType>('yearly');
  const [canClose, setCanClose] = useState(false);
  const [packages, setPackages] = useState<PurchasesPackage[]>([]);
  const [loading, setLoading] = useState(false);
  const [currentReviewIndex, setCurrentReviewIndex] = useState(0);
  const [expandedFaq, setExpandedFaq] = useState<number | null>(null);

  useEffect(() => {
    if (isOpen) {
      setCanClose(false);
      loadOfferings();

      const timer = setTimeout(() => {
        setCanClose(true);
      }, 3000);

      return () => clearTimeout(timer);
    }
  }, [isOpen]);

  const loadOfferings = async () => {
    const offerings = await getOfferings();
    setPackages(offerings);
  };

  const handleSubscribe = async () => {
    setLoading(true);
    try {
      // Find the package matching selected plan
      const pkg = packages.find((p) => {
        const id = p.identifier.toLowerCase();
        if (selectedPlan === 'monthly') return id.includes('month');
        if (selectedPlan === 'yearly') return id.includes('year') || id.includes('annual');
        if (selectedPlan === 'lifetime') return id.includes('lifetime');
        return false;
      });

      if (pkg) {
        const success = await purchasePackage(pkg);
        if (success) {
          onSubscribed();
          onClose();
        } else {
          // Purchase was cancelled or failed
          onError?.('Purchase was cancelled or could not be completed.');
        }
      } else {
        // No package found - this shouldn't happen in production
        onError?.('No subscription packages available. Please try again later.');
      }
    } catch (error: any) {
      console.error('Purchase error:', error);
      if (error?.userCancelled) {
        // User cancelled - no need to show error
      } else {
        onError?.(error?.message || 'Purchase failed. Please check your payment method and try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleRestore = async () => {
    setLoading(true);
    try {
      const success = await restorePurchases();
      if (success) {
        onSubscribed();
        onClose();
      } else {
        onError?.('No previous purchases found to restore.');
      }
    } catch (error: any) {
      console.error('Restore error:', error);
      onError?.(error?.message || 'Could not restore purchases. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleClose = () => {
    if (canClose) {
      onClose();
    }
  };

  return (
    <IonModal isOpen={isOpen} onDidDismiss={handleClose}>
      <IonContent className="paywall-content">
        <div className="paywall-content-inner">
          {/* Header */}
          <div style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '16px 20px',
            paddingTop: '60px',
            position: 'sticky',
            top: 0,
            backgroundColor: 'var(--bg-primary)',
            zIndex: 10,
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span style={{ fontSize: '20px', fontWeight: 700, color: 'var(--text-primary)' }}>
                REPLAP
              </span>
              <span style={{
                backgroundColor: '#ffd60a',
                color: '#000',
                fontSize: '12px',
                fontWeight: 600,
                padding: '4px 8px',
                borderRadius: '6px',
              }}>
                Pro
              </span>
            </div>
            <button
              onClick={handleClose}
              disabled={!canClose}
              style={{
                width: '32px',
                height: '32px',
                borderRadius: '50%',
                backgroundColor: canClose ? 'var(--bg-secondary)' : 'transparent',
                border: 'none',
                cursor: canClose ? 'pointer' : 'default',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: canClose ? 'var(--text-primary)' : 'white',
                fontSize: '14px',
                fontWeight: 600,
              }}
            >
              {canClose ? (
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                  <path d="M18 6L6 18M6 6l12 12" />
                </svg>
              ) : (
                <CountdownCircle initialCountdown={3} />
              )}
            </button>
          </div>

          {/* Hero Card */}
          <div style={{ padding: '0 20px', marginBottom: '24px' }}>
            <img
              src="/assets/Discount-Card.png"
              alt="RepLap Pro - 23.99$ Per Year"
              style={{
                width: '100%',
                borderRadius: '20px',
                display: 'block',
              }}
            />
          </div>

          {/* Title */}
          <div style={{ padding: '0 20px', marginBottom: '20px' }}>
            <h1 style={{
              fontSize: '26px',
              fontWeight: 700,
              color: 'var(--text-primary)',
              margin: 0,
            }}>
              Claim your <span style={{ color: '#009dff' }}>Discount</span> Now!
            </h1>
            <p style={{
              fontSize: '15px',
              color: 'var(--text-secondary)',
              marginTop: '8px',
            }}>
              What it includes
            </p>
          </div>

          {/* Features */}
          <div style={{ padding: '0 20px', marginBottom: '24px' }}>
            {[
              { icon: '✓', title: 'Unlimited Exercises', free: 'Free: Up to 7 exercises' },
              { icon: '📅', title: 'Full History', free: 'Free: 1 week only' },
              { icon: '🤖', title: 'AI Coach', free: 'Free: Not Available' },
              { icon: '🚫', title: 'No Annoying Paywall', free: 'Free: Paywall popups' },
              { icon: '📝', title: 'Custom Workouts', free: 'Free: Up to 4 workouts' },
            ].map((feature, idx) => (
              <div
                key={idx}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '12px',
                  padding: '14px 16px',
                  backgroundColor: 'var(--bg-secondary)',
                  borderRadius: '12px',
                  marginBottom: '8px',
                }}
              >
                <div style={{
                  width: '40px',
                  height: '40px',
                  borderRadius: '10px',
                  backgroundColor: 'var(--bg-primary)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '18px',
                }}>
                  {feature.icon}
                </div>
                <div>
                  <p style={{
                    fontSize: '16px',
                    fontWeight: 600,
                    color: 'var(--text-primary)',
                    margin: 0,
                  }}>
                    {feature.title}
                  </p>
                  <p style={{
                    fontSize: '13px',
                    color: 'var(--text-secondary)',
                    margin: 0,
                  }}>
                    {feature.free}
                  </p>
                </div>
              </div>
            ))}
          </div>

          {/* Pricing Options */}
          <div style={{
            display: 'flex',
            gap: '10px',
            padding: '0 20px',
            marginBottom: '20px',
          }}>
            {/* Monthly */}
            <button
              onClick={() => setSelectedPlan('monthly')}
              style={{
                flex: 1,
                padding: '16px 12px',
                borderRadius: '16px',
                border: selectedPlan === 'monthly' ? '2px solid #009dff' : '2px solid var(--border-color)',
                backgroundColor: 'var(--bg-secondary)',
                cursor: 'pointer',
                position: 'relative',
              }}
            >
              {selectedPlan === 'monthly' && (
                <span style={{
                  position: 'absolute',
                  top: '-10px',
                  right: '8px',
                  backgroundColor: '#009dff',
                  color: 'white',
                  fontSize: '10px',
                  fontWeight: 600,
                  padding: '2px 8px',
                  borderRadius: '10px',
                }}>
                  Pro
                </span>
              )}
              <p style={{
                fontSize: '14px',
                fontWeight: 600,
                color: '#009dff',
                margin: 0,
                marginBottom: '8px',
              }}>
                Monthly
              </p>
              <p style={{
                fontSize: '20px',
                fontWeight: 700,
                color: 'var(--text-primary)',
                margin: 0,
              }}>
                2.99$
              </p>
              <p style={{
                fontSize: '12px',
                color: 'var(--text-secondary)',
                margin: 0,
                marginTop: '4px',
              }}>
                billed monthly
              </p>
            </button>

            {/* Yearly */}
            <button
              onClick={() => setSelectedPlan('yearly')}
              style={{
                flex: 1,
                padding: '16px 12px',
                borderRadius: '16px',
                border: selectedPlan === 'yearly' ? '2px solid #009dff' : '2px solid var(--border-color)',
                backgroundColor: selectedPlan === 'yearly' ? 'rgba(0, 157, 255, 0.1)' : 'var(--bg-secondary)',
                cursor: 'pointer',
                position: 'relative',
              }}
            >
              <span style={{
                position: 'absolute',
                top: '-10px',
                left: '50%',
                transform: 'translateX(-50%)',
                backgroundColor: '#ffd60a',
                color: '#000',
                fontSize: '10px',
                fontWeight: 600,
                padding: '2px 8px',
                borderRadius: '10px',
              }}>
                Save 30%
              </span>
              {selectedPlan === 'yearly' && (
                <span style={{
                  position: 'absolute',
                  top: '-10px',
                  right: '8px',
                  backgroundColor: '#009dff',
                  color: 'white',
                  fontSize: '10px',
                  fontWeight: 600,
                  padding: '2px 8px',
                  borderRadius: '10px',
                }}>
                  Pro
                </span>
              )}
              <p style={{
                fontSize: '14px',
                fontWeight: 600,
                color: '#009dff',
                margin: 0,
                marginBottom: '8px',
              }}>
                Yearly
              </p>
              <p style={{
                fontSize: '20px',
                fontWeight: 700,
                color: 'var(--text-primary)',
                margin: 0,
              }}>
                23.99$
              </p>
              <p style={{
                fontSize: '12px',
                color: 'var(--text-secondary)',
                margin: 0,
                marginTop: '4px',
              }}>
                billed annually
              </p>
            </button>

            {/* Lifetime */}
            <button
              onClick={() => setSelectedPlan('lifetime')}
              style={{
                flex: 1,
                padding: '16px 12px',
                borderRadius: '16px',
                border: selectedPlan === 'lifetime' ? '2px solid #009dff' : '2px solid var(--border-color)',
                backgroundColor: 'var(--bg-secondary)',
                cursor: 'pointer',
                position: 'relative',
              }}
            >
              {selectedPlan === 'lifetime' && (
                <span style={{
                  position: 'absolute',
                  top: '-10px',
                  right: '8px',
                  backgroundColor: '#009dff',
                  color: 'white',
                  fontSize: '10px',
                  fontWeight: 600,
                  padding: '2px 8px',
                  borderRadius: '10px',
                }}>
                  Pro
                </span>
              )}
              <p style={{
                fontSize: '14px',
                fontWeight: 600,
                color: '#009dff',
                margin: 0,
                marginBottom: '8px',
              }}>
                Lifetime
              </p>
              <p style={{
                fontSize: '20px',
                fontWeight: 700,
                color: 'var(--text-primary)',
                margin: 0,
              }}>
                99.99$
              </p>
              <p style={{
                fontSize: '12px',
                color: 'var(--text-secondary)',
                margin: 0,
                marginTop: '4px',
              }}>
                Lifetime!
              </p>
            </button>
          </div>

          {/* Subscribe Button */}
          <div style={{ padding: '0 20px', marginBottom: '12px' }}>
            <button
              onClick={handleSubscribe}
              disabled={loading}
              style={{
                width: '100%',
                padding: '16px',
                backgroundColor: '#009dff',
                color: 'white',
                fontSize: '17px',
                fontWeight: 600,
                border: 'none',
                borderRadius: '14px',
                cursor: loading ? 'default' : 'pointer',
                opacity: loading ? 0.7 : 1,
              }}
            >
              {loading ? 'Processing...' : 'Subscribe'}
            </button>
          </div>

          {/* Cancel text */}
          <p style={{
            textAlign: 'center',
            fontSize: '13px',
            color: 'var(--text-secondary)',
            marginBottom: '24px',
          }}>
            Cancel Subscription at any time
          </p>

          {/* Stars */}
          <div style={{
            display: 'flex',
            justifyContent: 'center',
            gap: '4px',
            marginBottom: '16px',
          }}>
            {[1, 2, 3, 4, 5].map((star) => (
              <span key={star} style={{ fontSize: '24px', color: '#ffd60a' }}>★</span>
            ))}
          </div>

          {/* Reviews Section */}
          <h2 style={{
            fontSize: '20px',
            fontWeight: 700,
            color: 'var(--text-primary)',
            textAlign: 'center',
            marginBottom: '20px',
          }}>
            What our users say about us
          </h2>

          {/* Review Cards */}
          <div style={{
            padding: '0 20px',
            marginBottom: '20px',
            overflow: 'hidden',
          }}>
            <div style={{
              display: 'flex',
              transition: 'transform 0.3s ease',
              transform: `translateX(-${currentReviewIndex * 100}%)`,
            }}>
              {reviews.map((review, idx) => (
                <div
                  key={idx}
                  style={{
                    minWidth: '100%',
                    padding: '16px',
                    backgroundColor: 'var(--bg-secondary)',
                    borderRadius: '16px',
                    marginRight: '12px',
                  }}
                >
                  <div style={{ display: 'flex', gap: '2px', marginBottom: '8px' }}>
                    {[1, 2, 3, 4, 5].map((star) => (
                      <span
                        key={star}
                        style={{
                          fontSize: '14px',
                          color: star <= review.rating ? '#ffd60a' : '#ddd',
                        }}
                      >
                        ★
                      </span>
                    ))}
                  </div>
                  <p style={{
                    fontSize: '14px',
                    color: 'var(--text-primary)',
                    lineHeight: 1.5,
                    margin: 0,
                    marginBottom: '8px',
                  }}>
                    {review.text}
                  </p>
                  <p style={{
                    fontSize: '13px',
                    color: 'var(--text-secondary)',
                    margin: 0,
                  }}>
                    — {review.author}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Review Dots */}
          <div style={{
            display: 'flex',
            justifyContent: 'center',
            gap: '8px',
            marginBottom: '32px',
          }}>
            {reviews.map((_, idx) => (
              <button
                key={idx}
                onClick={() => setCurrentReviewIndex(idx)}
                style={{
                  width: '8px',
                  height: '8px',
                  borderRadius: '50%',
                  backgroundColor: idx === currentReviewIndex ? 'var(--text-primary)' : 'var(--border-color)',
                  border: 'none',
                  cursor: 'pointer',
                  padding: 0,
                }}
              />
            ))}
          </div>

          {/* FAQ Section */}
          <h2 style={{
            fontSize: '20px',
            fontWeight: 700,
            color: 'var(--text-primary)',
            textAlign: 'center',
            marginBottom: '16px',
          }}>
            Questions
          </h2>

          <div style={{ padding: '0 20px', marginBottom: '32px' }}>
            {faqs.map((faq, idx) => (
              <div
                key={idx}
                style={{
                  backgroundColor: 'var(--bg-secondary)',
                  borderRadius: '12px',
                  marginBottom: '8px',
                  overflow: 'hidden',
                }}
              >
                <button
                  onClick={() => setExpandedFaq(expandedFaq === idx ? null : idx)}
                  style={{
                    width: '100%',
                    padding: '16px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    backgroundColor: 'transparent',
                    border: 'none',
                    cursor: 'pointer',
                  }}
                >
                  <span style={{
                    fontSize: '15px',
                    fontWeight: 500,
                    color: 'var(--text-primary)',
                  }}>
                    {faq.question}
                  </span>
                  <div style={{
                    width: '28px',
                    height: '28px',
                    borderRadius: '50%',
                    backgroundColor: '#009dff',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}>
                    <svg
                      width="14"
                      height="14"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="white"
                      strokeWidth="2.5"
                      style={{
                        transform: expandedFaq === idx ? 'rotate(180deg)' : 'rotate(0deg)',
                        transition: 'transform 0.2s ease',
                      }}
                    >
                      <path d="m6 9 6 6 6-6" />
                    </svg>
                  </div>
                </button>
                {expandedFaq === idx && (
                  <div style={{ padding: '0 16px 16px' }}>
                    <p style={{
                      fontSize: '14px',
                      color: 'var(--text-secondary)',
                      lineHeight: 1.5,
                      margin: 0,
                    }}>
                      {faq.answer}
                    </p>
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* Footer */}
          <div style={{ padding: '0 20px', textAlign: 'center' }}>
            <p style={{
              fontSize: '13px',
              color: 'var(--text-secondary)',
              marginBottom: '4px',
            }}>
              Having an issue with any subscription?
            </p>
            <a
              href="mailto:contact@replap.com"
              style={{
                fontSize: '14px',
                color: '#009dff',
                textDecoration: 'none',
                fontWeight: 500,
              }}
            >
              contact@replap.com
            </a>

            <div style={{
              display: 'flex',
              justifyContent: 'center',
              gap: '24px',
              marginTop: '16px',
            }}>
              <button
                onClick={handleRestore}
                style={{
                  fontSize: '14px',
                  color: '#009dff',
                  background: 'none',
                  border: 'none',
                  cursor: 'pointer',
                }}
              >
                Restore Purchases
              </button>
            </div>

            <div style={{
              display: 'flex',
              justifyContent: 'center',
              gap: '24px',
              marginTop: '16px',
            }}>
              <a
                href="#"
                style={{
                  fontSize: '14px',
                  color: '#009dff',
                  textDecoration: 'none',
                }}
              >
                Privacy Policy
              </a>
              <a
                href="#"
                style={{
                  fontSize: '14px',
                  color: '#009dff',
                  textDecoration: 'none',
                }}
              >
                Terms & Conditions
              </a>
            </div>
          </div>
        </div>
      </IonContent>
    </IonModal>
  );
};

export default Paywall;
