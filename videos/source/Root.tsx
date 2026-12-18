import React from 'react';
import {Composition} from 'remotion';
import {IqraFilm} from './IqraFilm';
import {LaunchFilm} from './LaunchFilm';

export const Root: React.FC = () => (
  <>
    {/* v12 · 22 s kinetic ad */}
    <Composition id="Film16x9Uz" component={IqraFilm} durationInFrames={660} fps={30} width={1280} height={720} defaultProps={{lang: 'uz', portrait: false}} />
    <Composition id="Film16x9En" component={IqraFilm} durationInFrames={660} fps={30} width={1280} height={720} defaultProps={{lang: 'en', portrait: false}} />
    <Composition id="Film9x16Uz" component={IqraFilm} durationInFrames={660} fps={30} width={720} height={1280} defaultProps={{lang: 'uz', portrait: true}} />
    <Composition id="Film9x16En" component={IqraFilm} durationInFrames={660} fps={30} width={720} height={1280} defaultProps={{lang: 'en', portrait: true}} />

    {/* Official Launch Film · 56 s (1680 frames) */}
    <Composition id="Launch16x9Uz" component={LaunchFilm} durationInFrames={1680} fps={30} width={1280} height={720} defaultProps={{lang: 'uz', portrait: false}} />
    <Composition id="Launch16x9En" component={LaunchFilm} durationInFrames={1680} fps={30} width={1280} height={720} defaultProps={{lang: 'en', portrait: false}} />
    <Composition id="Launch9x16Uz" component={LaunchFilm} durationInFrames={1680} fps={30} width={720} height={1280} defaultProps={{lang: 'uz', portrait: true}} />
    <Composition id="Launch9x16En" component={LaunchFilm} durationInFrames={1680} fps={30} width={720} height={1280} defaultProps={{lang: 'en', portrait: true}} />
  </>
);
