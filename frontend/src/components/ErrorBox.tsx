interface ErrorBoxProps {
  message: string;
  onRetry?: () => void;
  className?: string;
}

/** Kotak galat sederhana dengan tombol Coba lagi opsional. */
export default function ErrorBox({ message, onRetry, className }: ErrorBoxProps) {
  return (
    <p
      role="alert"
      className={`rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800 ${className ?? ""}`}
    >
      {message}
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="ml-3 font-bold underline focus:outline-none focus-visible:ring-2 focus-visible:ring-hijauMenengah"
        >
          Coba lagi
        </button>
      )}
    </p>
  );
}
