import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { ExternalLink } from "lucide-react";
import { PlatformIcon } from "@/components/PlatformIcon";
import { api, rp, num, errMsg, fmtDate, PLATFORMS, TARGET_AKSI, isAksi } from "@/lib/api";

export const InstructionDialog = ({ c, onClose, onSubmit }) => (
  <Dialog open={!!c} onOpenChange={(o) => !o && onClose()}>
    <DialogContent className="rounded-2xl border-0 shadow-soft-lg max-w-lg" data-testid="instruction-dialog">
      {c && (
        <>
          <DialogHeader>
            <DialogTitle className="text-xl">{c.title}</DialogTitle>
            <DialogDescription>oleh {c.brand_name} · tutup {fmtDate(c.deadline)}</DialogDescription>
          </DialogHeader>
          {isAksi(c) ? (
            <div className="rounded-xl bg-primary/5 p-3" data-testid="instruction-target-aksi">
              <p className="text-xs text-muted-foreground font-medium">Target aksi · {c.category}</p>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {(c.target_actions || []).map((a) => <span key={a} className="px-2.5 py-1 rounded-lg bg-card text-sm font-bold">{TARGET_AKSI[a] || a}</span>)}
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-2 text-center">
              <Stat label="Rate" value={`${rp(c.rate_per_1k)}/1K`} />
              <Stat label="Min. views" value={num(c.min_views)} />
              <Stat label="Sisa budget" value={`${c.budget_left_pct}%`} />
            </div>
          )}
          <div className="flex gap-2 flex-wrap">
            {c.platforms.map((p) => (
              <span key={p} className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-secondary text-sm"><PlatformIcon p={p} /> {PLATFORMS[p]}</span>
            ))}
          </div>
          <pre className="whitespace-pre-wrap font-sans text-sm bg-secondary/60 rounded-xl p-4 max-h-64 overflow-auto" data-testid="instruction-text">{c.instructions}</pre>
          <button data-testid="instruction-submit-button" onClick={() => { onClose(); onSubmit(c); }} className="btn-primary">
            {isAksi(c) ? "Kirim bukti aksi" : "Submit video"}
          </button>
        </>
      )}
    </DialogContent>
  </Dialog>
);

const Stat = ({ label, value }) => (
  <div className="rounded-xl bg-primary/5 p-3">
    <p className="text-xs text-muted-foreground font-medium">{label}</p>
    <p className="font-bold text-sm mt-1">{value}</p>
  </div>
);

export const SubmitDialog = ({ c, onClose, onDone }) => {
  const [platform, setPlatform] = useState("");
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (c) { setPlatform(c.platforms[0]); setUrl(""); } }, [c]);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api.post("/submissions", { campaign_id: c.campaign_id, platform, video_url: url });
      toast.success("Video berhasil disubmit! Tunggu review brand.");
      onClose();
      onDone?.();
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={!!c} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="rounded-2xl border-0 shadow-soft-lg max-w-md" data-testid="submit-dialog">
        {c && (
          <form onSubmit={submit} className="space-y-4">
            <DialogHeader>
              <DialogTitle>Submit video</DialogTitle>
              <DialogDescription>{c.title}</DialogDescription>
            </DialogHeader>
            <div className="flex gap-2 flex-wrap">
              {c.platforms.map((p) => (
                <button type="button" key={p} data-testid={`submit-platform-${p}`} onClick={() => setPlatform(p)}
                  className={`flex items-center gap-1.5 px-3 h-10 rounded-xl border text-sm font-semibold transition-colors ${platform === p ? "bg-soft text-primary border-primary" : "border-border hover:bg-secondary"}`}>
                  <PlatformIcon p={p} /> {PLATFORMS[p]}
                </button>
              ))}
            </div>
            <input data-testid="submit-video-url-input" required value={url} onChange={(e) => setUrl(e.target.value)}
              placeholder={`https://www.${platform === "youtube" ? "youtube.com/shorts" : platform === "threads" ? "threads.net/@kamu/post" : platform === "facebook" ? "facebook.com/share/p" : platform + ".com/@kamu/video"}/...`}
              className="w-full h-12 px-4 rounded-xl border border-border bg-secondary/60 focus:outline-none focus:ring-2 focus:ring-primary" />
            <p className="text-xs text-muted-foreground">{isAksi(c)
              ? "Postingan harus publik. Kirim link postingan/bagikan sebagai bukti aksimu untuk diverifikasi admin."
              : `Video harus publik. Setelah konten disetujui, kamu bisa klaim views saat sudah mencapai minimal ${num(c.min_views)} views.`}</p>
            <button data-testid="submit-video-confirm-button" disabled={busy} className="btn-primary h-12 w-full">
              {busy ? "Mengirim..." : "Kirim submission"}
            </button>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
};

// Pop-up saat kartu misi diklik: link bukti + centang aksi yang sudah dilakukan.
export const AKSI_FORM = [
  ["like", "Like"],
  ["komentar", "Komentar"],
  ["follow", "Follow"],
  ["share", "Share"],
];

export const AksiFormDialog = ({ c, user, onClose, onLogin }) => {
  const [platform, setPlatform] = useState("");
  const [url, setUrl] = useState("");
  const [aksi, setAksi] = useState([]);
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (c) { setPlatform(c.platforms[0] || ""); setUrl(""); setAksi([]); } }, [c]);

  const toggle = (k) => setAksi((a) => (a.includes(k) ? a.filter((x) => x !== k) : [...a, k]));
  const target = c?.target_url || c?.post_url || c?.link_url || "";

  const submit = async (e) => {
    e.preventDefault();
    if (!user) return onLogin();
    if (!aksi.length) return toast.error("Centang minimal satu aksi yang sudah kamu lakukan.");
    setBusy(true);
    try {
      await api.post("/submissions", { campaign_id: c.campaign_id, platform, video_url: url.trim(), actions: aksi });
      toast.success("Bukti aksi terkirim! Tunggu verifikasi admin.");
      onClose();
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={!!c} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="rounded-2xl border-0 shadow-soft-lg max-w-md" data-testid="aksi-form-dialog">
        {c && (
          <form onSubmit={submit} className="space-y-4">
            <DialogHeader>
              <DialogTitle className="text-xl">{c.title}</DialogTitle>
              <DialogDescription>Lakukan aksi di postingan, lalu kirim link sebagai bukti.</DialogDescription>
            </DialogHeader>

            {target && (
              <a href={target} target="_blank" rel="noopener noreferrer" data-testid="aksi-target-link"
                className="flex items-center justify-center gap-2 h-11 rounded-xl border border-primary text-primary font-semibold hover:bg-soft">
                Buka postingan <ExternalLink className="h-4 w-4" />
              </a>
            )}

            {c.platforms.length > 1 && (
              <div className="flex gap-2 flex-wrap">
                {c.platforms.map((p) => (
                  <button type="button" key={p} data-testid={`aksi-platform-${p}`} onClick={() => setPlatform(p)}
                    className={`flex items-center gap-1.5 px-3 h-10 rounded-xl border text-sm font-semibold transition-colors ${platform === p ? "bg-soft text-primary border-primary" : "border-border hover:bg-secondary"}`}>
                    <PlatformIcon p={p} /> {PLATFORMS[p]}
                  </button>
                ))}
              </div>
            )}

            <div>
              <label htmlFor="aksi-url" className="text-sm font-semibold">Link URL bukti</label>
              <input id="aksi-url" data-testid="aksi-url-input" type="url" required value={url} onChange={(e) => setUrl(e.target.value)}
                placeholder="https://..." inputMode="url"
                className="mt-1.5 w-full h-12 px-4 rounded-xl border border-border bg-secondary/60 focus:outline-none focus:ring-2 focus:ring-primary" />
              <p className="mt-1 text-xs text-muted-foreground">Link komentar, postingan yang kamu share, atau profil yang kamu follow. Harus publik.</p>
            </div>

            <fieldset>
              <legend className="text-sm font-semibold">Aksi yang sudah dilakukan</legend>
              <div className="mt-1.5 grid grid-cols-2 gap-2">
                {AKSI_FORM.map(([k, label]) => (
                  <label key={k} data-testid={`aksi-check-${k}`}
                    className={`flex items-center gap-2 h-11 px-3 rounded-xl border text-sm font-semibold cursor-pointer transition-colors ${aksi.includes(k) ? "bg-soft text-primary border-primary" : "border-border hover:bg-secondary"}`}>
                    <input type="checkbox" className="accent-[#C8102E] h-4 w-4" checked={aksi.includes(k)} onChange={() => toggle(k)} />
                    {label}
                  </label>
                ))}
              </div>
            </fieldset>

            <button data-testid="aksi-submit-button" disabled={busy} className="btn-primary h-12 w-full">
              {!user ? "Masuk untuk mengirim" : busy ? "Mengirim..." : "Kirim bukti aksi"}
            </button>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
};
