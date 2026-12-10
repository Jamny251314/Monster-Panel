// 动画改自 CodePen「Star Wars BB-8」by borntofrappe
// https://codepen.io/borntofrappe/pen/pMxWgj
export default function Bb8Loader() {
  return (
    <svg className="startup-loader-art" viewBox="0 0 250 250" aria-hidden="true" focusable="false">
      <defs>
        <clipPath id="bb8-body">
          <circle cx="0" cy="0" r="33.75" />
        </clipPath>
        <clipPath id="bb8-len">
          <circle cx="0" cy="16.5" r="6.75" />
        </clipPath>
        <linearGradient id="bb8-lens" x1="0" x2="0.25" y1="0" y2="0.25" spreadMethod="repeat">
          <stop offset="0" stopColor="transparent" />
          <stop offset="0.5" stopColor="transparent" />
          <stop offset="0" stopColor="#fff" />
          <stop offset="1" stopColor="#fff" />
        </linearGradient>
        <path id="bb8-dash" strokeDasharray="20 4 2" d="M 0 0 h 26" />
        <path id="bb8-dash-small" d="M 0 0 h 8" />
        <path id="bb8-particle" d="M 0 -2 a 5 5 0 0 0 0 4 a 5 5 0 0 0 0 -4 m -2 2 a 5 5 0 0 0 4 0 a 5 5 0 0 0 -4 0" />
      </defs>

      <g
        className="bb8-lines"
        fill="none"
        stroke="#254256"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        transform="translate(0 152.5)"
      >
        <g id="bb8-ground" className="bb8-ground">
          <path
            strokeDasharray="40 6 6 6 120 6 40 6 6"
            d="M 1.25 0 h 20 a 3 3 0 0 1 6 0 h 160 a 3 3 0 0 1 6 0 h 55.5"
          />
          <g transform="translate(0 20)">
            <path
              strokeDasharray="30 15 50"
              d="M 60 0 h 8 a 3 3 0 0 1 6 0 h 50 a 3 3 0 0 1 6 0 h 10"
            />
            <g transform="translate(0 20)">
              <path d="M 85 0 h 15 a 3 3 0 0 1 6 0 h 7" />
            </g>
          </g>
        </g>
        <use href="#bb8-ground" transform="translate(-250 0)" />
      </g>

      <g
        className="bb8-lines"
        fill="none"
        stroke="#254256"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        transform="translate(86 56)"
      >
        <g>
          <use href="#bb8-dash" className="bb8-dash" style={{ animationDelay: '-0.75s' }} />
          <g transform="translate(10 15)">
            <use href="#bb8-dash" className="bb8-dash" style={{ animationDelay: '-0.6s' }} />
          </g>

          <g fill="#FF7761" stroke="#FF7761">
            <g transform="translate(10 7.5)">
              <use href="#bb8-particle" className="bb8-particle" transform="scale(0.9)" style={{ animationDelay: '-0.8s' }} />
            </g>
            <g transform="translate(80 50)">
              <use href="#bb8-particle" className="bb8-particle" transform="scale(1.2)" style={{ animationDelay: '-0.5s' }} />
            </g>
            <g transform="translate(95 40)">
              <use href="#bb8-particle" className="bb8-particle" transform="scale(0.6)" style={{ animationDelay: '-0.4s' }} />
            </g>
            <g transform="translate(115 58)">
              <use href="#bb8-particle" className="bb8-particle" transform="scale(0.6)" style={{ animationDelay: '-0.25s' }} />
            </g>
            <g transform="translate(100 65)">
              <use href="#bb8-particle" className="bb8-particle" transform="scale(0.5)" style={{ animationDelay: '-0.37s' }} />
            </g>
            <g transform="translate(65 78)">
              <use href="#bb8-particle" className="bb8-particle" transform="scale(0.7)" style={{ animationDelay: '-0.55s' }} />
            </g>
            <g transform="translate(30 90)">
              <use href="#bb8-particle" className="bb8-particle" transform="scale(0.7)" style={{ animationDelay: '-0.7s' }} />
            </g>
          </g>

          <g fill="#FDC33E" stroke="#FDC33E">
            <g transform="translate(60 18)">
              <use href="#bb8-particle" className="bb8-particle" transform="scale(1.1)" style={{ animationDelay: '-0.62s' }} />
            </g>
            <g transform="translate(40 40)">
              <use href="#bb8-particle" className="bb8-particle" transform="scale(1)" style={{ animationDelay: '-0.75s' }} />
            </g>
            <g transform="translate(100 40)">
              <use href="#bb8-particle" className="bb8-particle" transform="scale(0.5)" style={{ animationDelay: '-0.25s' }} />
            </g>
            <g transform="translate(90 52)">
              <use href="#bb8-particle" className="bb8-particle" transform="scale(0.85)" style={{ animationDelay: '-0.34s' }} />
            </g>
            <g transform="translate(65 68)">
              <use href="#bb8-particle" className="bb8-particle" transform="scale(0.6)" style={{ animationDelay: '-0.55s' }} />
            </g>
          </g>

          <g fill="#449AAB" stroke="#449AAB">
            <g transform="translate(20 25)">
              <use href="#bb8-particle" className="bb8-particle" transform="scale(1.3)" style={{ animationDelay: '-0.8s' }} />
            </g>
          </g>
          <g fill="#39B4C1" stroke="#39B4C1">
            <g transform="translate(28 12)">
              <use href="#bb8-particle" className="bb8-particle" transform="scale(0.8)" style={{ animationDelay: '-0.88s' }} />
            </g>
            <g transform="translate(46 58)">
              <use href="#bb8-particle" className="bb8-particle" transform="scale(0.75)" style={{ animationDelay: '-0.66s' }} />
            </g>
            <g transform="translate(30 80)">
              <use href="#bb8-particle" className="bb8-particle" transform="scale(0.75)" style={{ animationDelay: '-0.74s' }} />
            </g>
          </g>
        </g>
      </g>

      <g
        fill="#EBF2FB"
        stroke="#254256"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        transform="translate(1.25 1.25)"
      >
        <g transform="translate(100 50)">
          <g transform="translate(0 65)">
            <g className="bb8-base" transform="translate(0 0) rotate(-40)">
              <g transform="translate(0 -65)">
                <g transform="translate(0 65)">
                  <g className="bb8-center">
                    <circle cx="0" cy="0" r="35" />
                    <g clipPath="url(#bb8-body)">
                      <path fill="none" d="M -15 -25 L 35 0 L -5 28 z" />
                      <circle fill="#FEC140" cx="-15" cy="-25" r="22" />
                      <circle cx="-15" cy="-25" r="9" />
                      <ellipse fill="#FEC140" cx="35" cy="0" ry="30" rx="10" />
                      <ellipse fill="#FEC140" cx="-5" cy="28" rx="20" ry="18" />
                      <ellipse cx="-5" cy="28" rx="8" ry="7.2" />
                      <circle fill="#254256" stroke="none" cx="7" cy="1" r="2" />
                      <circle fill="#254256" stroke="none" cx="-22" cy="4.5" r="2" />
                      <g stroke="none" fill="#254256" opacity="0.2">
                        <path d="M -45 0 a 45 45 0 0 1 90 0 a 55 55 0 0 0 -90 0" />
                        <path transform="rotate(-15)" d="M -35 0 a 35 35 0 0 0 70 0 a 37 37 0 0 1 -70 0" />
                      </g>
                    </g>
                  </g>
                </g>

                <g>
                  <path d="M -29 29 l 6 8 h 46 l 6 -8 a 29 29 0 0 0 -58 0" />
                  <g stroke="none">
                    <path
                      opacity="0.85"
                      fill="#fff"
                      d="M 0 1.25 a 27.75 27.75 0 0 0 -27.75 27.25 h 5 a 27.5 27.5 0 0 1 22.75 -27.25"
                    />
                    <path
                      opacity="0.15"
                      fill="#254256"
                      d="M 0 1.25 a 27.75 27.75 0 0 1 27.75 27.25 h -5 a 27.5 27.5 0 0 0 -22.75 -27.25"
                    />
                    <path
                      opacity="0.25"
                      fill="#254256"
                      d="M -27.75 28.5 l 6 8 h 43.5 l 6 -8 h -15.25 q -5 0 -5 -10 h -15 q 0 10 -5 10"
                    />
                  </g>
                  <circle cx="0" cy="16.5" r="8" fill="#295A6E" />
                  <g clipPath="url(#bb8-len)">
                    <g className="bb8-reflection">
                      <circle cx="0" cy="16.5" r="8" fill="url(#bb8-lens)" opacity="0.1" />
                    </g>
                  </g>
                  <circle cx="17" cy="24" r="3" stroke="none" fill="#254256" />
                </g>
              </g>
            </g>
          </g>
        </g>
      </g>

      <g
        className="bb8-lines"
        fill="none"
        stroke="#254256"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        transform="translate(102 77)"
      >
        <g>
          <use className="bb8-dash" href="#bb8-dash-small" style={{ animationDelay: '-0.56s' }} />
          <g transform="translate(28 47)">
            <use className="bb8-dash" href="#bb8-dash-small" style={{ animationDelay: '-0.4s' }} />
            <g transform="translate(5 5)">
              <use className="bb8-dash" href="#bb8-dash-small" style={{ animationDelay: '-0.34s' }} />
              <g transform="translate(13 0)">
                <use
                  className="bb8-dash"
                  strokeDasharray="3 5"
                  href="#bb8-dash-small"
                  style={{ animationDelay: '-0.3s' }}
                />
              </g>
            </g>
          </g>
        </g>
      </g>
    </svg>
  );
}
