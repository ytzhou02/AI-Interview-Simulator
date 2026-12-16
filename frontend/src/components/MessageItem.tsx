import type { InterviewMessage } from '../types/interview';
import { RichText } from './RichText';

interface MessageItemProps {
  message: InterviewMessage;
  animateCandidate?: boolean;
  showQuote?: boolean;
  elementRef?: (el: HTMLElement | null) => void;
}

export function MessageItem({
  message,
  animateCandidate = false,
  showQuote = true,
  elementRef,
}: MessageItemProps) {
  if (message.sender === 'candidate') {
    return (
      <article
        ref={elementRef}
        className={`msg-candidate${animateCandidate ? ' animate-in' : ''}`}
        aria-label="你的回答"
      >
        <span className="msg-candidate-label">你的回答</span>
        <div className="msg-candidate-body">
          <RichText text={message.text} />
        </div>
      </article>
    );
  }

  return (
    <article
      ref={elementRef}
      className="msg-interviewer-past"
      aria-label={message.isFollowUp ? '历史追问' : '历史问题'}
    >
      <div className="msg-meta-row tabular-nums">
        <span>第 {message.mainQuestionIndex} 题</span>
        {message.isFollowUp && (
          <span className="followup-badge-past">追问</span>
        )}
      </div>
      {showQuote && message.isFollowUp && message.quotedExcerpt && (
        <blockquote className="quoted-excerpt quoted-excerpt-past">
          引用回答：「{message.quotedExcerpt}」
        </blockquote>
      )}
      <div className="msg-interviewer-past-text">
        <RichText text={message.text} />
      </div>
    </article>
  );
}
