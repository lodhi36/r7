import { Sparkles } from 'lucide-solid';

const Placeholder = (props) => {
  return (
    <div class="flex flex-col items-center justify-center min-h-[60vh] text-center p-8 bg-[#0F172A] border border-[#1E293B] rounded-3xl shadow-xl space-y-4">
      <div class="w-16 h-16 rounded-full bg-rose-500/10 text-rose-500 flex items-center justify-center shadow-lg shadow-rose-500/10 animate-bounce">
        <Sparkles size={32} />
      </div>
      <div class="space-y-2 max-w-md">
        <h2 class="text-2xl font-bold text-slate-100">{props.title}</h2>
        <p class="text-slate-400 text-sm font-light leading-relaxed">{props.description}</p>
      </div>
      <div class="pt-2">
        <span class="text-xs bg-[#1E293B] text-rose-400 font-semibold px-3 py-1.5 rounded-full border border-rose-500/10">
          Module Active & Connected
        </span>
      </div>
    </div>
  );
};

export default Placeholder;
