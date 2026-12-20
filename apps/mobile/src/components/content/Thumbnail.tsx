import { useEffect, useState } from 'react';
import { Image, View } from 'react-native';
import type { Video } from '@mind/core';
import { Artwork } from './Artwork';

interface ThumbnailProps {
  video: Video;
  height?: number;
  quiet?: boolean;
}

/**
 * Official YouTube thumbnail when available, with a graceful fallback to the
 * procedural MIND artwork if the image fails or the video is demo content.
 */
export function Thumbnail({ video, height = 90, quiet }: ThumbnailProps) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [video.thumbnailUrl]);

  if (video.thumbnailUrl && !failed) {
    return (
      <View style={{ height, width: '100%', backgroundColor: '#0A0A0A' }}>
        <Image
          source={{ uri: video.thumbnailUrl }}
          style={{ width: '100%', height: '100%' }}
          resizeMode="cover"
          onError={() => setFailed(true)}
          accessibilityLabel={`Miniatura de ${video.title}`}
        />
      </View>
    );
  }
  return <Artwork seed={`${video.id}:${video.categoryIds[0] ?? 'mind'}`} height={height} quiet={quiet} />;
}
