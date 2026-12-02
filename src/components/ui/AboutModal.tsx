import { Music2 } from 'lucide-react';
import { Modal } from './Modal';

interface AboutModalProps {
  open: boolean;
  onClose: () => void;
}

export function AboutModal({ open, onClose }: AboutModalProps) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Sobre o VnMusic"
      size="md"
      icon={
        <span className="grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-br from-blue-500 via-blue-600 to-cyan-400 text-white shadow-glow-sm">
          <Music2 className="h-5 w-5" strokeWidth={2.2} />
        </span>
      }
      footer={
        <button type="button" onClick={onClose} className="btn btn-primary">
          Fechar
        </button>
      }
    >
      <div className="space-y-5">
        <section aria-labelledby="about-objective">
          <p id="about-objective" className="label">
            Objetivo
          </p>
          <p className="mt-2 text-sm leading-relaxed text-slate-300">
            O VnMusic é uma plataforma pessoal de streaming de áudio desenvolvida para organizar,
            armazenar e reproduzir músicas na nuvem de forma rápida e acessível em qualquer
            dispositivo. A biblioteca sincroniza entre o computador e o telemóvel, e as músicas
            podem ser guardadas no dispositivo para ouvir sem internet.
          </p>
        </section>

        <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-4">
          <p className="label">Autoria e direitos</p>
          <p className="mt-2 text-sm font-semibold text-white">Desenvolvido por Paulo Vinícius</p>
          <p className="mt-1 text-xs leading-relaxed text-slate-500">
            © 2026 VnMusic — Todos os direitos reservados.
          </p>
        </div>
      </div>
    </Modal>
  );
}
