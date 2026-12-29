import { useEffect, useMemo, useRef, useState } from 'react';
import { ExternalLink, Play, X } from 'lucide-react';
import {
  getYouTubePlayerEmbedUrl,
  getYouTubePreviewEmbedUrl,
  getYouTubeThumbnailUrl,
  sanitizeImageUrl,
  type SiteConfig,
  type VideoItem,
  type WorkItem,
} from '../data/portfolio';

interface WorksSectionProps {
  finePointer: boolean;
  reducedMotion: boolean;
  config: SiteConfig;
  works: WorkItem[];
  videos: VideoItem[];
}

export function WorksSection({
  finePointer,
  reducedMotion,
  config,
  works,
  videos,
}: WorksSectionProps) {
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [activeWorkId, setActiveWorkId] = useState<string | null>(null);
  const [peekWork, setPeekWork] = useState<WorkItem | null>(null);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const [modalMono, setModalMono] = useState<boolean>(false);
  const peekRef = useRef<HTMLDivElement | null>(null);
  const dialogRef = useRef<HTMLDialogElement | null>(null);

  // Video gallery state
  const [selectedVideoCategory, setSelectedVideoCategory] = useState<string>('All');
  const [activeVideoId, setActiveVideoId] = useState<string | null>(null);
  const [previewVideoId, setPreviewVideoId] = useState<string | null>(null);
  const [thumbFallback, setThumbFallback] = useState<Record<string, 'mq' | 'err'>>({});
  const previewTimerRef = useRef<number | null>(null);
  const videoDialogRef = useRef<HTMLDialogElement | null>(null);

  const categories = useMemo(() => {
    const unique = Array.from(new Set(works.map((w) => w.category).filter(Boolean)));
    return ['All', ...unique];
  }, [works]);

  const effectiveCategory = categories.includes(selectedCategory) ? selectedCategory : 'All';

  const visibleWorks = useMemo(
    () =>
      effectiveCategory === 'All'
        ? works
        : works.filter((work) => work.category === effectiveCategory),
    [effectiveCategory, works]
  );

  const activeWork = useMemo(
    () => (activeWorkId ? works.find((w) => w.id === activeWorkId) ?? null : null),
    [activeWorkId, works]
  );

  const videoCategories = useMemo(() => {
    const unique = Array.from(new Set(videos.map((v) => v.category).filter(Boolean)));
    return ['All', ...unique];
  }, [videos]);

  const effectiveVideoCategory = videoCategories.includes(selectedVideoCategory)
    ? selectedVideoCategory
    : 'All';

  const visibleVideos = useMemo(
    () =>
      effectiveVideoCategory === 'All'
        ? videos
        : videos.filter((video) => video.category === effectiveVideoCategory),
    [effectiveVideoCategory, videos]
  );

  const activeVideo = useMemo(
    () => (activeVideoId ? videos.find((v) => v.id === activeVideoId) ?? null : null),
    [activeVideoId, videos]
  );

  const openDialog = (workId: string) => {
    setModalMono(false);
    setActiveWorkId(workId);
  };

  const closeDialog = () => {
    dialogRef.current?.close();
    setActiveWorkId(null);
    setModalMono(false);
  };

  const stepDialog = (direction: -1 | 1) => {
    if (!activeWorkId || visibleWorks.length === 0) return;
    const currentPos = visibleWorks.findIndex((w) => w.id === activeWorkId);
    const basePos = currentPos < 0 ? 0 : currentPos;
    const nextWork =
      visibleWorks[(basePos + direction + visibleWorks.length) % visibleWorks.length];
    setModalMono(false);
    setActiveWorkId(nextWork.id);
  };

  const openVideoDialog = (videoId: string) => {
    if (previewTimerRef.current !== null) {
      window.clearTimeout(previewTimerRef.current);
      previewTimerRef.current = null;
    }
    setPreviewVideoId(null);
    setActiveVideoId(videoId);
  };

  const closeVideoDialog = () => {
    videoDialogRef.current?.close();
    setActiveVideoId(null);
  };

  const stepVideoDialog = (direction: -1 | 1) => {
    if (!activeVideoId || visibleVideos.length === 0) return;
    const currentPos = visibleVideos.findIndex((v) => v.id === activeVideoId);
    const basePos = currentPos < 0 ? 0 : currentPos;
    const nextVideo =
      visibleVideos[(basePos + direction + visibleVideos.length) % visibleVideos.length];
    setActiveVideoId(nextVideo.id);
  };

  useEffect(() => {
    const dlg = dialogRef.current;
    if (!dlg) return;
    if (activeWorkId !== null && !dlg.open) {
      dlg.showModal();
    }
  }, [activeWorkId]);

  useEffect(() => {
    const dlg = videoDialogRef.current;
    if (!dlg) return;
    if (activeVideoId !== null && !dlg.open) {
      dlg.showModal();
    }
  }, [activeVideoId]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (activeWorkId !== null) {
        if (e.key === 'ArrowRight') {
          e.preventDefault();
          stepDialog(1);
        } else if (e.key === 'ArrowLeft') {
          e.preventDefault();
          stepDialog(-1);
        }
        return;
      }
      if (activeVideoId !== null) {
        if (e.key === 'ArrowRight') {
          e.preventDefault();
          stepVideoDialog(1);
        } else if (e.key === 'ArrowLeft') {
          e.preventDefault();
          stepVideoDialog(-1);
        }
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  });

  useEffect(() => {
    return () => {
      if (previewTimerRef.current !== null) {
        window.clearTimeout(previewTimerRef.current);
      }
    };
  }, []);

  const startVideoPreview = (videoId: string) => {
    if (reducedMotion || activeVideoId !== null) return;
    if (previewTimerRef.current !== null) {
      window.clearTimeout(previewTimerRef.current);
    }
    previewTimerRef.current = window.setTimeout(() => {
      setPreviewVideoId(videoId);
    }, 220);
  };

  const stopVideoPreview = (videoId: string) => {
    if (previewTimerRef.current !== null) {
      window.clearTimeout(previewTimerRef.current);
      previewTimerRef.current = null;
    }
    setPreviewVideoId((current) => (current === videoId ? null : current));
  };

  const handleRowPointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!finePointer || !peekRef.current) return;
    peekRef.current.style.transform = `translate(${e.clientX + 28}px, ${e.clientY - 150}px) rotate(-3deg)`;
  };

  const renderArtwork = (work: WorkItem | null, fallbackArtClass: string, isBanner = false) => {
    const safeImg = work ? sanitizeImageUrl(work.imageUrl) : '';
    const hasValidImg = Boolean(safeImg) && work && !failedImages[work.id];

    return (
      <div className={`art ${work?.artClass || fallbackArtClass}`} id={isBanner ? 'dart' : undefined}>
        {hasValidImg && work ? (
          <img
            src={safeImg}
            alt={work.title}
            referrerPolicy="no-referrer"
            onError={() => setFailedImages((prev) => ({ ...prev, [work.id]: true }))}
          />
        ) : null}
      </div>
    );
  };

  const fs = config.fontSizes;

  return (
    <>
      <section
        id="works"
        style={{
          ['--sec-h-size' as string]: `${fs.worksHeading}px`,
          ['--sec-sub-size' as string]: `${fs.worksSubheading}px`,
        }}
      >
        <div className="wrap">
          <h2>{config.worksHeading}</h2>
          <p className="sub">{config.worksSubheading}</p>
          <div className="filters" id="filters" role="group" aria-label="Filter works">
            {categories.map((category) => (
              <button
                key={category}
                type="button"
                className="chip"
                aria-pressed={effectiveCategory === category}
                onClick={() => setSelectedCategory(category)}
              >
                {category}
              </button>
            ))}
          </div>

          {config.worksLayout === 'showcase' ? (
            <div className={`works-showcase size-${config.worksCardSize || 'md'}`}>
              {visibleWorks.map((work, idx) => {
                const align = work.displayAlign || (idx % 2 === 0 ? 'left' : 'right');
                const size = work.displaySize || 'md';
                const frame = work.mediaFrame;
                return (
                  <button
                    key={work.id}
                    type="button"
                    className={`wcard-split align-${align} wsize-${size}`}
                    style={{
                      ['--wcard-aspect' as string]: frame.aspect,
                      ['--wcard-img-fit' as string]: frame.fit,
                      ['--wcard-img-pos' as string]: `${frame.posX}% ${frame.posY}%`,
                      ['--wcard-img-zoom' as string]: `${frame.zoom / 100}`,
                      ['--wcard-title-size' as string]: `${work.titleSize}px`,
                      ['--wcard-desc-size' as string]: `${work.descSize}px`,
                    }}
                    onClick={() => openDialog(work.id)}
                  >
                    <div className="wcard-media">{renderArtwork(work, 'a0', false)}</div>
                    <div className="wcard-body">
                      <p className="wcard-meta">
                        <span>{work.category}</span>
                        <span aria-hidden="true">·</span>
                        <span>{work.year}</span>
                        <span aria-hidden="true">·</span>
                        <span>{work.client}</span>
                      </p>
                      <h3>{work.title}</h3>
                      <p className="wcard-desc">{work.description}</p>
                      <span className="wcard-cta">Read case study →</span>
                    </div>
                  </button>
                );
              })}
            </div>
          ) : config.worksLayout === 'grid' ? (
            <div className={`works-grid size-${config.worksCardSize || 'md'}`}>
              {visibleWorks.map((work) => {
                const size = work.displaySize || 'md';
                const frame = work.mediaFrame;
                return (
                  <button
                    key={work.id}
                    type="button"
                    className={`wcard-tile wsize-${size}`}
                    style={{
                      ['--wcard-aspect' as string]: frame.aspect,
                      ['--wcard-img-fit' as string]: frame.fit,
                      ['--wcard-img-pos' as string]: `${frame.posX}% ${frame.posY}%`,
                      ['--wcard-img-zoom' as string]: `${frame.zoom / 100}`,
                      ['--wcard-title-size' as string]: `${work.titleSize}px`,
                    }}
                    onClick={() => openDialog(work.id)}
                  >
                    <div className="wcard-tile-media">{renderArtwork(work, 'a0', false)}</div>
                    <div className="wcard-tile-body">
                      <h3>{work.title}</h3>
                      <p className="wcard-meta">
                        <span>{work.category}</span>
                        <span aria-hidden="true">·</span>
                        <span>{work.year}</span>
                        <span aria-hidden="true">·</span>
                        <span>{work.client}</span>
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="list" id="list">
              {works.map((work) => {
                const hidden = effectiveCategory !== 'All' && work.category !== effectiveCategory;
                return (
                  <button
                    key={work.id}
                    type="button"
                    className={`wr${hidden ? ' hide' : ''}`}
                    data-c={work.category}
                    style={{ ['--wcard-title-size' as string]: `${work.titleSize}px` }}
                    onClick={() => openDialog(work.id)}
                    onPointerEnter={() => {
                      if (finePointer) setPeekWork(work);
                    }}
                    onPointerMove={handleRowPointerMove}
                    onPointerLeave={() => {
                      if (finePointer) setPeekWork(null);
                    }}
                  >
                    <b>{work.title}</b>
                    <span>{work.category}</span>
                    <span>{work.year}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </section>

      <section
        id="videos"
        style={{
          ['--sec-h-size' as string]: `${fs.videosHeading}px`,
          ['--sec-sub-size' as string]: `${fs.videosSubheading}px`,
        }}
      >
        <div className="wrap">
          <h2>{config.videosHeading}</h2>
          <p className="sub">{config.videosSubheading}</p>
          {videoCategories.length > 2 ? (
            <div className="filters" role="group" aria-label="Filter videos">
              {videoCategories.map((category) => (
                <button
                  key={category}
                  type="button"
                  className="chip"
                  aria-pressed={effectiveVideoCategory === category}
                  onClick={() => setSelectedVideoCategory(category)}
                >
                  {category}
                </button>
              ))}
            </div>
          ) : null}

          {visibleVideos.length === 0 ? (
            <div className="video-empty">
              <p>No YouTube videos added in this category yet.</p>
            </div>
          ) : (
            <div className="video-grid">
              {visibleVideos.map((video) => {
                const isPreviewing = previewVideoId === video.id && !reducedMotion;
                const fallbackState = thumbFallback[video.id];
                const thumbUrl =
                  fallbackState === 'mq'
                    ? getYouTubeThumbnailUrl(video.youtubeId, 'mqdefault')
                    : getYouTubeThumbnailUrl(video.youtubeId, 'hqdefault');
                const previewEmbed = isPreviewing
                  ? getYouTubePreviewEmbedUrl(video.youtubeId)
                  : '';

                return (
                  <button
                    key={video.id}
                    type="button"
                    className="vcard"
                    aria-label={`Play YouTube video: ${video.title}`}
                    style={{ ['--vcard-title-size' as string]: `${video.titleSize}px` }}
                    onClick={() => openVideoDialog(video.id)}
                    onPointerEnter={() => {
                      if (finePointer) startVideoPreview(video.id);
                    }}
                    onPointerLeave={() => {
                      if (finePointer) stopVideoPreview(video.id);
                    }}
                    onFocus={() => startVideoPreview(video.id)}
                    onBlur={() => stopVideoPreview(video.id)}
                  >
                    <div className="vframe">
                      {fallbackState !== 'err' && thumbUrl ? (
                        <img
                          src={thumbUrl}
                          alt={video.title}
                          referrerPolicy="no-referrer"
                          className="vthumb"
                          onError={() => {
                            setThumbFallback((prev) => ({
                              ...prev,
                              [video.id]: prev[video.id] === 'mq' ? 'err' : 'mq',
                            }));
                          }}
                        />
                      ) : (
                        <div className="art a0" />
                      )}

                      {isPreviewing && previewEmbed ? (
                        <iframe
                          src={previewEmbed}
                          title={`${video.title} preview`}
                          className="vpreview-iframe"
                          allow="autoplay; encrypted-media"
                          tabIndex={-1}
                          aria-hidden="true"
                        />
                      ) : null}

                      <div className="vscrim" aria-hidden="true" />
                      <span className="vplay" aria-hidden="true">
                        <Play className="w-4 h-4 fill-current" />
                        <span>{isPreviewing ? 'Previewing' : 'Play'}</span>
                      </span>
                    </div>

                    <div className="vmeta">
                      <h3>{video.title}</h3>
                      <p className="vinfo">
                        <span>{video.category}</span>
                        <span aria-hidden="true">·</span>
                        <span>{video.year}</span>
                        <span aria-hidden="true">·</span>
                        <span>{video.client}</span>
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </section>

      <section
        id="services"
        style={{
          ['--sec-h-size' as string]: `${fs.servicesHeading}px`,
          ['--sec-sub-size' as string]: `${fs.servicesSubheading}px`,
        }}
      >
        <div className="wrap">
          <h2>{config.servicesHeading}</h2>
          <p className="sub">{config.servicesSubheading}</p>
          <div className="svc">
            {config.services.map((service, idx) => (
              <div
                key={`${service.title}-${idx}`}
                style={{
                  ['--svc-title-size' as string]: `${service.titleSize ?? 30}px`,
                  ['--svc-desc-size' as string]: `${service.descSize ?? 15}px`,
                }}
              >
                <h3>{service.title}</h3>
                <p>{service.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <div
        className="peek"
        id="peek"
        ref={peekRef}
        aria-hidden="true"
        style={{
          opacity: peekWork ? 1 : 0,
          ['--wcard-img-fit' as string]: peekWork?.mediaFrame.fit || 'cover',
          ['--wcard-img-pos' as string]: peekWork
            ? `${peekWork.mediaFrame.posX}% ${peekWork.mediaFrame.posY}%`
            : '50% 50%',
          ['--wcard-img-zoom' as string]: peekWork ? `${peekWork.mediaFrame.zoom / 100}` : '1',
        }}
      >
        {renderArtwork(peekWork, 'a0', false)}
      </div>

      <dialog
        id="dlg"
        ref={dialogRef}
        aria-labelledby="dt"
        style={{
          ['--wcard-img-fit' as string]: activeWork?.mediaFrame.fit || 'cover',
          ['--wcard-img-pos' as string]: activeWork
            ? `${activeWork.mediaFrame.posX}% ${activeWork.mediaFrame.posY}%`
            : '50% 50%',
          ['--wcard-img-zoom' as string]: activeWork ? `${activeWork.mediaFrame.zoom / 100}` : '1',
        }}
        onClose={() => {
          setActiveWorkId(null);
          setModalMono(false);
        }}
        onClick={(e) => {
          if (e.target === dialogRef.current) {
            closeDialog();
          }
        }}
      >
        <button
          type="button"
          className={`dlg-art-toggle${modalMono ? ' is-mono' : ' is-color'}`}
          aria-pressed={modalMono}
          aria-label={`Toggle artwork display mode. Currently ${modalMono ? 'monochrome' : 'color'}`}
          onClick={() => setModalMono((prev) => !prev)}
        >
          {renderArtwork(activeWork, 'a0', true)}
          <span className="dlg-art-mode" aria-hidden="true">
            {modalMono ? 'Monochrome · Click for Color' : 'Color · Click for Monochrome'}
          </span>
        </button>
        <div className="in">
          <div>
            <h3 id="dt" style={{ fontSize: activeWork ? `${activeWork.titleSize}px` : undefined }}>
              {activeWork?.title}
            </h3>
            <p id="dd" style={{ fontSize: activeWork ? `${activeWork.descSize}px` : undefined }}>
              {activeWork?.description}
            </p>
          </div>
          <dl>
            <div>
              <dt>Client</dt>
              <dd id="dc">{activeWork?.client}</dd>
            </div>
            <div>
              <dt>Role</dt>
              <dd id="dr">{activeWork?.role}</dd>
            </div>
            <div>
              <dt>Year</dt>
              <dd id="dy">{activeWork?.year}</dd>
            </div>
            <div>
              <dt>Outcome</dt>
              <dd id="dres">{activeWork?.result}</dd>
            </div>
          </dl>
          <form
            method="dialog"
            className="acts"
            onSubmit={(e) => {
              e.preventDefault();
              closeDialog();
            }}
          >
            <button
              type="button"
              className="btn ghost"
              id="prev"
              onClick={() => stepDialog(-1)}
            >
              Previous
            </button>
            <button
              type="button"
              className="btn ghost"
              id="next"
              onClick={() => stepDialog(1)}
            >
              Next
            </button>
            <button type="submit" className="btn">
              Close
            </button>
          </form>
        </div>
      </dialog>

      <dialog
        id="vdlg"
        ref={videoDialogRef}
        aria-labelledby="vdt"
        onClose={() => setActiveVideoId(null)}
        onClick={(e) => {
          if (e.target === videoDialogRef.current) {
            closeVideoDialog();
          }
        }}
      >
        <div className="vplayer">
          {activeVideo ? (
            <iframe
              key={activeVideo.id}
              src={getYouTubePlayerEmbedUrl(activeVideo.youtubeId)}
              title={activeVideo.title}
              className="vplayer-iframe"
              allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
              allowFullScreen
            />
          ) : null}
          <button
            type="button"
            className="vdlg-close"
            aria-label="Close video player"
            onClick={closeVideoDialog}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="in">
          <div>
            <h3 id="vdt" style={{ fontSize: activeVideo ? `${activeVideo.titleSize}px` : undefined }}>
              {activeVideo?.title}
            </h3>
            <p style={{ fontSize: activeVideo ? `${activeVideo.descSize}px` : undefined }}>
              {activeVideo?.description}
            </p>
          </div>
          <dl>
            <div>
              <dt>Client</dt>
              <dd>{activeVideo?.client}</dd>
            </div>
            <div>
              <dt>Category</dt>
              <dd>{activeVideo?.category}</dd>
            </div>
            <div>
              <dt>Year</dt>
              <dd>{activeVideo?.year}</dd>
            </div>
          </dl>
          <form
            method="dialog"
            className="acts"
            onSubmit={(e) => {
              e.preventDefault();
              closeVideoDialog();
            }}
          >
            <button
              type="button"
              className="btn ghost"
              onClick={() => stepVideoDialog(-1)}
            >
              Previous
            </button>
            <button
              type="button"
              className="btn ghost"
              onClick={() => stepVideoDialog(1)}
            >
              Next
            </button>
            {activeVideo ? (
              <a
                className="btn ghost"
                href={activeVideo.youtubeUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                <ExternalLink className="w-4 h-4 inline-block mr-2 align-text-bottom" />
                Watch on YouTube
              </a>
            ) : null}
            <button type="submit" className="btn">
              Close
            </button>
          </form>
        </div>
      </dialog>
    </>
  );
}
