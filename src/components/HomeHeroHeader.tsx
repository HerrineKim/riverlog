import Image from "next/image";

export type HomeHeroHeaderProps = {
  nickname: string;
  author: string;
  headline: string;
  role?: string;
  photo?: string;
};

export default function HomeHeroHeader({
  nickname,
  author,
  headline,
  role,
  photo,
}: HomeHeroHeaderProps) {
  const NameTag = headline ? "p" : "h1";

  return (
    <>
      <div className="flex items-center gap-4">
        {photo && (
          <Image
            src={photo}
            alt={`${nickname}(${author}) 프로필 사진`}
            width={160}
            height={160}
            priority
            sizes="4rem"
            className="size-14 shrink-0 rounded-full border border-line object-cover object-[50%_18%] sm:size-16"
          />
        )}
        <div className="min-w-0">
          <NameTag
            className={
              headline
                ? "font-semibold text-fg-strong"
                : "font-display text-4xl leading-[1.08] font-normal tracking-tight text-fg-strong sm:text-5xl lg:text-6xl"
            }
          >
            {nickname} <span className="font-normal text-muted">· {author}</span>
          </NameTag>
          {role && (
            <p className={headline ? "text-sm text-muted" : "mt-1.5 text-sm text-muted sm:text-base"}>
              {role}
            </p>
          )}
        </div>
      </div>

      {headline && (
        <h1 className="mt-8 max-w-3xl font-display text-4xl leading-[1.08] text-fg-strong sm:text-6xl">
          {headline}
        </h1>
      )}
    </>
  );
}
