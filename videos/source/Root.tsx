import React from 'react';
import {Composition} from 'remotion';
import {IqraFilm} from './IqraFilm';
export const Root: React.FC = () => (
  <>
    <Composition id="Film16x9Uz" component={IqraFilm} durationInFrames={660} fps={30} width={1280} height={720} defaultProps={{lang: 'uz', portrait: false}} />
    <Composition id="Film16x9En" component={IqraFilm} durationInFrames={660} fps={30} width={1280} height={720} defaultProps={{lang: 'en', portrait: false}} />
    <Composition id="Film9x16Uz" component={IqraFilm} durationInFrames={660} fps={30} width={720} height={1280} defaultProps={{lang: 'uz', portrait: true}} />
    <Composition id="Film9x16En" component={IqraFilm} durationInFrames={660} fps={30} width={720} height={1280} defaultProps={{lang: 'en', portrait: true}} />
  </>
);
