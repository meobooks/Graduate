import { useState } from 'react';
import { Card } from '../../shared/components/Card.tsx';

const options = ['Mình sẽ đến', 'Mình chưa chắc', 'Mình không đến được'];

/** Preview of the RSVP choices. The answer lives in this page only and is not sent anywhere. */
export function RsvpPreview() {
  const [choice, setChoice] = useState('');
  return (
    <Card className="reveal text-center">
      <h2 className="font-display mb-3 text-2xl font-extrabold text-accent">Bạn sẽ đến chứ?</h2>
      <div className="flex flex-col gap-2.5">
        {options.map((option) => (
          <button
            key={option}
            type="button"
            aria-pressed={choice === option}
            onClick={() => setChoice(option)}
            className="rounded-full border-2 border-accent px-4 py-3 font-extrabold text-accent aria-pressed:bg-accent aria-pressed:text-white"
          >
            {option}
          </button>
        ))}
      </div>
      <p role="status" className="mt-3 text-sm text-muted">
        Bản xem trước: câu trả lời chưa được gửi đi.
      </p>
    </Card>
  );
}
