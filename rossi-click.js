// A one-shot greeting in the desk pet's original linework. The SVG is a
// trusted, local template. Each click has its own timeline and SVG paint IDs.
(() => {
  'use strict';
  const root=document.documentElement;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const active=new Map();
  let greeting;
  function artwork() {
    if (!greeting) {
      greeting=document.createElement('template');
      greeting.innerHTML=`<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink"
     width="100%" height="100%" viewBox="-183 -122 1260 1260" fill="none"
     stroke="#09080b" stroke-width="8" stroke-linejoin="round" stroke-linecap="round">
  <title>洛茜 · 眨眼问好</title>
  <defs>
    <linearGradient id="cape" x1=".5" y1="0" x2=".52" y2="1">
      <stop stop-color="#ce4338"/><stop offset=".58" stop-color="#dd473e"/><stop offset="1" stop-color="#e74839"/>
    </linearGradient>
    <linearGradient id="inside" x1=".22" y1=".6" x2=".65" y2="1">
      <stop stop-color="#d6e5ea"/><stop offset=".68" stop-color="#f3f9fa"/><stop offset="1" stop-color="#d0e1e8"/>
    </linearGradient>
    <linearGradient id="ear" x1="0" y1=".6" x2="1" y2=".4">
      <stop stop-color="#b73228"/><stop offset=".58" stop-color="#dd4739"/><stop offset="1" stop-color="#d03e33"/>
    </linearGradient>
    <linearGradient id="fluff" x1=".7" y1=".2" x2=".4" y2=".87">
      <stop stop-color="#fff0d6"/><stop offset=".56" stop-color="#ffe6d5"/><stop offset="1" stop-color="#fff1e2"/>
    </linearGradient>
    <linearGradient id="fringe" x1=".35" y1="0" x2=".58" y2=".84">
      <stop stop-color="#efdbab"/><stop offset=".48" stop-color="#f7e8c1"/><stop offset="1" stop-color="#f9e9c3"/>
    </linearGradient>
    <linearGradient id="lock" x1="0" y1=".02" x2=".64" y2=".92">
      <stop stop-color="#e7cc95"/><stop offset=".35" stop-color="#f8e9c3"/><stop offset=".83" stop-color="#faedc8"/><stop offset="1" stop-color="#f7e7b9"/>
    </linearGradient>
    <linearGradient id="under" x1="0" y1=".66" x2="1" y2=".43">
      <stop stop-color="#efd396"/><stop offset=".51" stop-color="#ddb878"/><stop offset="1" stop-color="#f1d89e"/>
    </linearGradient>
    <linearGradient id="skin" x1=".4" y1="0" x2=".55" y2="1">
      <stop stop-color="#fffefc"/><stop offset=".75" stop-color="#fffef9"/><stop offset="1" stop-color="#fffdf8"/>
    </linearGradient>
    <radialGradient id="cheek">
      <stop stop-color="#ffbba6" stop-opacity=".29"/><stop offset=".61" stop-color="#ffcebb" stop-opacity=".2"/>
      <stop offset="1" stop-color="#ffd9d2" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="iris" x1=".6" y1="0" x2=".5" y2="1">
      <stop stop-color="#d09b42"/><stop offset=".55" stop-color="#f2cd64"/><stop offset="1" stop-color="#fff295"/>
    </linearGradient>
    <linearGradient id="ribbon" x1=".05" y1=".2" x2=".94" y2=".82">
      <stop stop-color="#5a5b6b"/><stop offset=".55" stop-color="#383947"/><stop offset="1" stop-color="#555562"/>
    </linearGradient>
    <linearGradient id="metal" x1=".11" y1=".14" x2=".89" y2=".85">
      <stop stop-color="#fcfbfc"/><stop offset=".48" stop-color="#dcdce2"/><stop offset="1" stop-color="#bdbcc2"/>
    </linearGradient>
    <linearGradient id="skirt" x2=".03" y2="1">
      <stop stop-color="#141321"/><stop offset="1" stop-color="#323646"/>
    </linearGradient>
    <linearGradient id="sleeve" x1=".4" y1=".26" x2=".55" y2="1">
      <stop stop-color="#a12222"/><stop offset=".5" stop-color="#d13a2e"/><stop offset="1" stop-color="#ef503c"/>
    </linearGradient>
    <clipPath id="lid"><rect x="-62" y="0" width="124" height="108"/></clipPath>
    <g id="eye">
      <g clip-path="url(#lid)">
        <g>
          <path d="M-43-8 C-49 35-47 76-5 77 C39 78 48 49 45-8 Z" fill="url(#iris)" stroke="#481f0e" stroke-width="5"/>
          <path d="M-38 53 Q0 44 39 48 Q33 72 0 74 Q-29 74-38 53" fill="#fff48c" opacity=".42" stroke="none"/>
          <path d="M-30 60 Q-17 56-4 57 Q-18 61-27 65Z" fill="#fff7ad" stroke="none"/>
        </g>
      </g>
      <g>
        <path fill="#040306" stroke="none" d="M-87-14 C-44-13 21-16 55-13 Q64-12 63 10 C17 11-43 11-87 12Z">
        </path>
      </g>
    </g>
    <g id="clasp">
      <circle r="26.5" fill="#7588b9" stroke-width="6"/>
      <circle r="15" fill="#ffedba" stroke="#161522" stroke-width="6.2"/>
      <path d="M-7-6 Q-3-10 3-8" stroke="#fffbe1" stroke-width="4"/>
      <path d="M-16-13 Q-10-21 2-21" stroke="#d1defb" stroke-width="3"/>
      <path d="M-38 19 Q-37 9-25 12 Q0 32 24 12 Q35 10 38 22 C40 38 21 54 1 54 C-19 54-40 43-38 19Z" fill="#fffefa" stroke-width="7"/>
      <path d="M-32 22 Q-7 42 28 20 Q5 50-28 34Z" fill="#eaeff7" stroke="none"/>
    </g>
    <clipPath id="bust"><path d="M0 0H890V940Q477 1150 0 940Z"/></clipPath>
  </defs>
  <!-- Back of hood. The two hood layers rock together about the collar. -->
  <g>
    <animateTransform attributeName="transform" type="rotate" values="0 466 817;3 466 817;-5.5 466 817;-4 466 817;1 466 817;0 466 817" keyTimes="0;.12;.36;.60;.82;1" dur="1.06s" fill="freeze"/>
    <path fill="url(#cape)" stroke-width="11"
      d="M4 647 C20 557 72 427 127 389 L673 327 Q829 464 868 586
         C871 647 852 698 817 747 Q790 785 777 813 Q751 829 718 838
         Q670 856 619 843 Q603 838 580 847
         L380 847 Q297 904 229 880 Q162 864 106 832
         C82 792 33 762 6 694 Q-4 674 4 647Z"/>
    <path fill="url(#inside)" stroke="#4e1f1b" stroke-width="3.5"
      d="M61 746 L165 545 L578 323 L849 655 C836 724 791 755 770 802
         Q687 845 621 834 Q590 826 547 846 L380 836
         Q327 880 253 877 Q201 865 119 821 Q105 790 61 746Z"/>
    <path fill="#c5d9e2" stroke="none" d="M95 705 Q110 766 170 798 L233 745 L172 612Z M776 581 L843 653 L816 673 L775 710Z"/>
    <path d="M62 745 Q97 781 116 820 Q188 862 269 875 M739 816 L772 802 Q797 763 810 743"
          stroke="#ff8a6f" stroke-width="4"/>
  </g>
  <g clip-path="url(#bust)">
  <!-- Collar, tunic and cropped waist. -->
  <path fill="#fffdf3" stroke-width="10" d="M321 954 L261 1065 L601 1065 L593 1038 Q617 1034 648 1016 Q641 987 607 937 L540 904 L372 923Z"/>
  <path fill="#ffdfd2" stroke="none" d="M308 989 L354 1013 L367 989 L317 974Z M600 956 L620 967 L625 978 L591 966Z"/>
  <path d="M578 984 Q587 1015 594 1040" stroke-width="9"/>
  <path fill="url(#skirt)" stroke-width="8" d="M389 955 C379 984 362 1026 344 1064 L565 1064 Q553 1017 554 964Z"/>
  <path d="M368 1018 C414 1034 510 1032 555 1017 M530 1031 L536 1059 M405 1031 L397 1061" stroke="#11121b" stroke-width="3.6"/>
  <path fill="#71deda" stroke="#191926" stroke-width="3" d="M440 982 L478 979 L471 1061 L426 1061Z"/>
  <path fill="#fff" stroke="none" d="M434 1023 Q452 1027 475 1023 L474 1038 Q450 1042 432 1038Z"/>
  <path fill="#131422" opacity=".22" stroke="none" d="M395 967 Q466 984 552 965 L553 1008 Q465 1021 392 1007Z"/>
  <path stroke-width="10" d="M262 1065 H600"/>
  <g>
    <path fill="#ffe1d7" stroke-width="7" d="M437 796 L448 848 L489 848 L494 784Z"/>
    <path fill="#f0b5a8" stroke="none" d="M443 809 L489 796 L486 819 L446 828Z"/>
    <path fill="#fffefd" stroke-width="6.5" d="M403 860 L469 836 L541 857 L568 981 Q544 1005 398 998Z"/>
    <path fill="#ffddd0" stroke="none" d="M411 886 L458 848 Q460 881 453 903 Q428 917 411 901Z M490 855 L534 883 L531 908 L499 900Z"/>
    <path d="M419 934 Q455 959 475 992 M472 921 L485 991 M496 919 Q502 955 502 990 Q523 959 545 934" stroke="#cdcace" stroke-width="3.2"/>
    <path d="M451 838 Q467 843 484 837 L493 850 L473 862 L450 851Z" fill="#353847" stroke-width="6"/>
    <path d="M467 857 Q472 852 479 858" stroke="#8c8c96" stroke-width="4"/>
    <path d="M472 862 C447 873 470 941 490 908 C500 891 486 858 472 862Z" fill="#fffefd" stroke-width="6"/>
    <path d="M468 867 C460 880 468 911 481 910" stroke="#dad4d7" stroke-width="4.5"/>
    <path fill="url(#sleeve)" stroke-width="9"
      d="M419 831 Q424 807 446 829 L459 846 Q442 871 410 890 Q411 933 406 1013
         Q371 1008 341 980 Q321 975 287 974 Q303 939 322 899 Q352 837 385 836Z"/>
    <path fill="#f04b38" stroke="none" d="M309 939 Q324 963 358 963 L402 1004 L344 976 L294 970Z"/>
    <path fill="#9b2424" stroke="none" d="M376 848 L418 836 L428 826 L451 845 L404 886 L404 936 Q396 916 370 934 L332 895Z"/>
    <path d="M318 936 Q361 951 395 971 M386 871 L397 902" stroke="#a72720" stroke-width="3.6"/>
    <path fill="#f8f8f6" stroke-width="6" d="M341 860 L381 898 L360 926 L323 899Z"/>
    <path fill="url(#sleeve)" stroke-width="9" d="M485 844 Q487 806 506 824
      Q559 826 587 846 Q608 867 642 937 Q597 983 559 992 Q552 922 537 882 Q508 867 485 844Z"/>
    <path fill="#a52927" stroke="none" d="M497 827 L548 833 L579 845 L563 876 L552 908 L541 878 L490 846Z"/>
    <path d="M556 847 L550 895 M563 950 L614 916" stroke="#902123" stroke-width="3.6"/>
    <path fill="#fffefa" stroke-width="6" d="M582 843 L605 868 L593 897 L565 872Z"/>
  </g>
  </g>
  <g>
    <animateTransform attributeName="transform" type="rotate" values="0 466 817;3 466 817;-5.5 466 817;-4 466 817;1 466 817;0 466 817" keyTimes="0;.12;.36;.60;.82;1" dur="1.06s" fill="freeze"/>
    <!-- Asymmetric ears, seated under the raised edge of the hood. -->
    <g>
      <animateTransform attributeName="transform" type="rotate" values="0 198 287;-7 198 287;5 198 287;-2 198 287;1 198 287;0 198 287;0 198 287" keyTimes="0;.14;.32;.50;.68;.85;1" dur="1.06s" fill="freeze"/>
      <path fill="url(#ear)" stroke-width="11.5" d="M70 390 C62 280 90 94 125 31
          Q129 21 139 27 C210 61 307 147 374 238 L168 415Z"/>
      <path fill="#fffefd" stroke="none" d="M132 32 Q190 71 256 142 Q295 180 319 244 L144 380 C109 261 97 113 132 32Z"/>
      <path fill="#94201f" stroke="none" d="M130 28 Q86 175 128 351 L101 364 C89 300 80 129 130 28Z"/>
      <path fill="#f5e4b8" stroke="#69512d" stroke-width="4" d="M129 345 C109 239 112 162 151 75 Q157 63 219 114 Q276 165 303 249 L190 365Z"/>
      <path fill="url(#fluff)" stroke="none" d="M129 335 Q103 194 153 83 C193 111 250 174 278 243 L180 333Z"/>
      <path d="M152 79 Q209 111 273 234 Q228 163 152 79Z" fill="#9f875f" stroke="none"/>
      <path fill="#fffefd" stroke="none" d="M183 321 L161 298 L168 275 Q139 237 145 216 L180 200
        Q181 174 188 164 L224 193 Q250 187 303 243Z"/>
      <path d="M134 29 C102 133 110 258 136 348 Q92 202 119 79Z" fill="#0a080b" stroke="none"/>
    </g>
    <g>
      <animateTransform attributeName="transform" type="rotate" values="0 558 218;9 558 218;-5 558 218;4 558 218;-1 558 218;1 558 218;0 558 218" keyTimes="0;.14;.32;.50;.68;.85;1" dur="1.06s" fill="freeze"/>
      <path fill="url(#ear)" stroke-width="11.5" d="M395 241 C436 147 488 57 532-2
         Q537-8 548-1 C613 58 675 173 706 298 L584 345Z"/>
      <path fill="#fffefd" stroke="none" d="M534 6 Q537-1 542 2 Q637 94 696 280 L495 237 Q498 111 534 6Z"/>
      <path fill="url(#fluff)" stroke="#7c653e" stroke-width="4" d="M495 227 C508 133 523 78 546 43 Q618 119 678 287Z"/>
      <path d="M546 44 Q526 93 516 133 Q531 73 551 47Z" fill="#e5c887" stroke="none"/>
      <path fill="#fffefd" stroke="none" d="M498 221 L519 156 Q530 140 559 124 L566 160
        Q595 146 610 171 L609 195 Q639 202 640 272Z"/>
      <path d="M532 1 Q504 104 501 218 L495 220 Q498 98 532 1Z" fill="#150f12" stroke="none"/>
    </g>
    <!-- Rear locks, cheeks and eyes. -->
    <path fill="url(#under)" stroke-width="7" d="M157 512 Q45 724 151 764 L248 710 L682 659 L741 720 Q859 639 690 485 L302 296Z"/>
    <path d="M128 655 L140 729 L115 687Z M727 570 Q771 617 765 654 L787 591Z" stroke="none" fill="#c89d5a"/>
    <path fill="url(#skin)" stroke-width="9" d="M204 527 Q334 351 552 393 L665 463 L644 549
      C645 605 642 655 655 699 C675 762 582 802 489 818 Q385 823 304 803 C256 766 242 643 204 527Z"/>
    <path d="M300 510 L620 455 Q613 489 638 561 L593 534 L587 609 L539 571 L512 634
      L446 572 L416 642 L375 607 L331 683Z" fill="#fce4d5" stroke="none"/>
    <ellipse cx="339" cy="751" rx="70" ry="32" fill="url(#cheek)" stroke="none" transform="rotate(8 339 751)"/>
    <ellipse cx="600" cy="708" rx="56" ry="30" fill="url(#cheek)" stroke="none" opacity=".81" transform="rotate(-12 600 708)"/>
    <g stroke="none" fill="#ff9088" opacity="0">
      <animate attributeName="opacity" values="0;0;.38;.38;0;0" keyTimes="0;.2;.33;.62;.81;1" dur="1.06s"/>
      <ellipse cx="343" cy="756" rx="38" ry="15"/>
      <ellipse cx="599" cy="711" rx="35" ry="14" transform="rotate(-12 599 711)"/>
    </g>
    <use xlink:href="#eye" transform="translate(360 660) rotate(-8.2)"/>
    <g transform="translate(571 625) rotate(-10.6) scale(-.873 .94)">
      <g>
        <animateTransform attributeName="transform" type="scale" values="1 1;1 1;1 .03;1 .03;1 1;1 1" keyTimes="0;.23;.31;.57;.65;1" dur="1.06s"/>
        <use xlink:href="#eye"/>
      </g>
      <path d="M-66 19Q-7 -13 52 20" stroke-width="20" opacity="0">
        <animate attributeName="opacity" values="0;0;1;1;0;0" keyTimes="0;.29;.31;.57;.61;1" dur="1.06s"/>
      </path>
    </g>
    <path d="M489 695 Q494 684 501 688 L510 694 Q505 699 499 699Z" stroke="none" fill="#ffe4d3"/>
    <path d="M493 694 L499 696" stroke="#f2cdbd" stroke-width="3"/>
    <path d="M472 759 Q495 739 507 751" stroke-width="8">
      <animate attributeName="d" values="M472 759 Q495 739 507 751;M472 759 Q495 739 507 751;M457 744 Q488 779 520 733;M457 744 Q488 779 520 733;M472 759 Q495 739 507 751;M472 759 Q495 739 507 751" keyTimes="0;.18;.32;.62;.8;1" dur="1.06s"/>
    </path>
    <path d="M366 589 Q382 603 419 619 L413 629 Q378 629 366 589Z"
          fill="#f4e5bf" stroke="#93743f" stroke-width="3.8"/>
    <!-- Cream hair, with the hood's stepped shadow and the split centre fringe. -->
    <path fill="url(#fringe)" stroke-width="5.8"
      d="M180 502 L287 331 L510 258 L699 335 L730 513 L647 561
         Q616 549 614 522 Q596 521 593 503 L576 489 C584 532 599 595 591 624
         L551 563 Q552 596 543 604 L514 626 Q479 595 443 555 L415 632 L418 616
         Q399 607 369 588 Q360 624 332 670 Q323 628 321 534
         L298 551 L303 577 L258 619 L186 617Z"/>
    <path fill="#e0c692" opacity=".68" stroke="none"
      d="M180 523 L426 256 L552 273 L553 361 L471 381 L489 409 Q340 434 327 453
         Q301 498 240 525 L236 606 L160 633Z"/>
    <path fill="#fff6da" stroke="none" d="M287 465 Q416 423 490 410 Q387 429 343 451Z M474 382 L526 387 L483 396Z"/>
    <path fill="#402719" stroke="none" d="M325 431 Q324 504 324 551 L317 553 Q320 471 325 431Z
      M526 382 Q557 409 580 504 L572 486 Q553 427 526 382Z M574 487 Q566 468 563 455 L578 491Z"/>
    <path fill="#fffef1" stroke="none" d="M430 474 C430 454 456 446 480 446 C506 446 506 483 479 487
        C461 490 430 489 430 474Z M505 454 Q521 425 540 446 Q551 471 527 474 Q508 474 505 454Z"/>
    <path fill="#fff9da" stroke="none" d="M327 515 Q332 613 335 649 L347 628 L337 639Z"/>
    <path d="M510 595 Q531 583 552 561 Q551 596 518 615 L515 608 Q537 596 544 575 L514 600Z"
          fill="#856330" stroke="none"/>
    <path d="M519 601 L544 579 L526 602Z" fill="#fff7d5" stroke="none"/>
    <!-- The twin tails hang from enamel rings. -->
    <g>
      <animateTransform attributeName="transform" type="rotate" values="0 235 845;7 235 845;-16 235 845;10 235 845;-5 235 845;2 235 845;0 235 845" keyTimes="0;.14;.32;.50;.68;.85;1" dur="1.06s" fill="freeze"/>
      <path d="M209 849 Q190 900 153 923 Q152 938 187 946 Q194 969 210 982 L237 962 L260 971 L275 948 L293 945 L308 929 Q278 889 266 855Z"
            fill="url(#lock)" stroke-width="9"/>
      <path d="M159 925 Q194 944 218 912 Q229 940 265 929 Q284 928 298 935 L288 942 L272 944 L259 964 L236 957 L210 975 L192 943Z"
        fill="url(#under)" stroke="none"/>
      <path d="M204 897 L220 917 L217 902 L247 909 L241 891Z" fill="#ffeebd" stroke="none"/>
    </g>
    <g>
      <animateTransform attributeName="transform" type="rotate" values="0 692 804;-8 692 804;16 692 804;-10 692 804;7 692 804;-2 692 804;0 692 804" keyTimes="0;.14;.32;.50;.68;.85;1" dur="1.06s" fill="freeze"/>
      <path d="M661 818 L624 896 L647 902 L659 928 L686 917 L712 933 Q723 928 731 904 Q751 902 765 890 Q739 857 715 810Z"
            fill="url(#lock)" stroke-width="9"/>
      <path d="M631 892 Q672 894 685 879 C714 909 711 850 723 866 Q727 883 754 890 L729 900 L712 927 L688 911 L662 923 L650 898Z"
         fill="url(#under)" stroke="none"/>
    </g>
    <path d="M145 592 Q148 672 139 805 Q136 824 189 854 Q239 879 280 862
       Q338 835 322 802 Q265 677 254 470Z" fill="url(#lock)" stroke-width="8.5"/>
    <path d="M144 636 Q155 704 144 805 L174 663 L253 554 L247 515Z" fill="#e7c889" opacity=".38" stroke="none"/>
    <path d="M160 649 L175 607 L261 534 L248 554 L181 632Z" fill="#efd49a" stroke="none"/>
    <path d="M163 815 C171 795 262 787 304 827 Q273 871 212 857 Q184 850 163 815Z" fill="url(#under)" stroke="none"/>
    <path d="M200 620 Q250 721 295 771 Q225 705 200 620Z" fill="#cbad70" stroke="none"/>
    <path d="M199 621 L226 637 L237 590 L268 693 L240 648 L224 679Z" fill="#fffefa" stroke="none"/>
    <path d="M636 464 Q649 527 645 560 Q640 631 655 696 Q669 755 594 786 Q598 818 638 831
       C694 846 786 798 777 755 L709 489" fill="url(#lock)" stroke="none"/>
    <path d="M635 510 Q648 557 645 582 Q640 631 655 696 Q669 755 594 786 Q598 818 638 831
       C694 846 786 798 777 755 L723 566" stroke-width="8"/>
    <path d="M721 560 L744 665 L729 585Z" fill="#e2be79" stroke="none"/>
    <path d="M613 805 Q648 765 715 755 Q747 753 758 776 Q689 844 638 827Z" fill="url(#under)" stroke="none"/>
    <path d="M656 694 Q691 634 707 591 Q691 651 656 694Z" fill="#cfac6b" stroke="none"/>
    <path d="M659 660 L676 565 L690 598 L706 584 L684 627 L676 608Z" fill="#fffef8" stroke="none"/>
    <use xlink:href="#clasp" transform="translate(235 845) rotate(5)"/>
    <use xlink:href="#clasp" transform="translate(692 804) rotate(-12) scale(.97)"/>
    <!-- Red hood. Heavy outside contour, fine stepped seam against the hair. -->
    <path fill="url(#cape)" stroke="none"
      d="M3 648 Q29 511 74 415 L182 326 Q229 274 301 237
         C315 211 446 184 484 206 L499 213 L540 245 L537 222 Q576 239 603 261 L599 235
         Q639 248 674 279 L672 267 L701 278 C765 332 840 498 868 588
         Q869 625 849 664 L777 590 L648 531 L670 477 L596 429 L642 371 Q597 346 555 337 L564 307
         L479 286 L519 343 L346 361 L371 408 L256 458 L286 506 L168 584 L176 616 Q101 691 62 746 Q-6 696 3 648Z"/>
    <path d="M1 667 Q25 529 67 431 M180 326 Q227 273 301 236" stroke-width="10"/>
    <path fill="#09080b" stroke="none" d="M296 239 Q335 187 459 194 Q476 195 484 206 Q367 201 296 239Z"/>
    <path d="M498 213 L540 245 L537 222 Q576 239 603 261 L599 235 Q639 248 674 279 L671 266" stroke-width="5"/>
    <path d="M700 277 C765 332 840 498 868 588" stroke-width="11.5"/>
    <path fill="#a02422" stroke="none" d="M62 743 Q13 698 7 663 Q35 669 71 718Z M37 507 L72 421 L154 395 Q82 525 76 603 Q62 557 77 513Z"/>
    <path fill="#902727" stroke="none" d="M749 357 Q801 436 809 587 Q798 470 749 357Z"/>
    <path fill="#ff7a4b" stroke="none" d="M709 341 Q710 330 722 330 C730 333 717 354 709 341Z"/>
    <path d="M644 373 L666 391 L636 439 M670 480 L701 496 L687 537" stroke="#9c2522" stroke-width="3"/>
    <path d="M62 746 Q101 691 176 616 L168 584 L286 506 L256 458 L371 408 L346 361
             L519 343 L479 286 L564 307 L555 337 Q597 346 642 371 L596 429 L670 477 L648 531 L777 590 L849 664"
             stroke-width="7.2"/>
    <path d="M165 540 L201 454 L238 500Z M254 419 Q260 383 271 358 L315 394Z M368 326 Q382 291 403 265 L453 316Z"
          fill="#782326" stroke="#8e2423" stroke-width="2.5"/>
    <path d="M278 507 L163 581 M350 355 L512 338 M658 476 L589 430" stroke="#f66e51" stroke-width="2.8" opacity=".76"/>
    <!-- Striped cord and the folded black and silver ribbon. -->
    <g>
      <path fill="url(#ribbon)" stroke-width="7" d="M79 365 Q76 338 60 351 C20 372-3 439 23 456 Q34 435 69 436 L115 411Z"/>
      <path fill="url(#metal)" stroke-width="3" d="M71 358 Q27 407 36 438 L22 454 Q-5 421 53 358 Q67 344 71 358Z"/>
      <path d="M110 336 C76 303 21 462 102 490 Q110 493 110 477 Q110 462 171 428
         L181 352 L126 350Z" fill="url(#ribbon)" stroke-width="7.4"/>
      <path d="M107 333 Q86 331 69 388 Q47 466 105 488 L107 470 Q75 419 115 343Z"
         fill="url(#metal)" stroke-width="3.5"/>
      <path fill="url(#ribbon)" stroke-width="7" d="M179 321 Q182 334 241 332 Q257 380 234 385
         C211 397 196 445 211 467 Q218 480 204 478
         C151 465 122 395 138 347 Q163 292 179 321Z"/>
      <path fill="url(#metal)" stroke-width="3" d="M179 322 Q163 295 140 348 Q118 438 200 475 Q216 482 205 462
         Q139 393 179 322Z"/>
    </g>
    <path d="M318 231 C313 261 266 331 227 352" stroke-width="38"/>
    <path d="M318 231 C313 261 266 331 227 352" stroke="#889dd8" stroke-width="27"/>
    <path d="M318 231 C313 261 266 331 227 352" stroke="#eb585a" stroke-width="27" stroke-dasharray="20 23" stroke-dashoffset="-6" stroke-linecap="butt"/>
    <path d="M310 230 C301 262 259 325 222 345" stroke="#e5f5ff" opacity=".34" stroke-width="3"/>
  </g>
  <!-- The little heart rises and settles just outside the hood. -->
  <g opacity="0">
    <animate attributeName="opacity" values="0;0;1;1;0;0" keyTimes="0;.21;.31;.72;.93;1" dur="1.06s"/>
    <animateTransform attributeName="transform" type="translate" values="785 470;785 470;880 301;917 184;898 74;898 74" keyTimes="0;.20;.34;.65;.94;1" dur="1.06s"/>
    <g>
      <animateTransform attributeName="transform" type="scale" values=".08;.08;1.15;.97;1;.64;.64" keyTimes="0;.21;.34;.43;.66;.94;1" dur="1.06s"/>
      <g transform="rotate(14)">
        <path fill="#ee4c4b" stroke-width="12" d="M0 -36C-59 -125 -160 -19 0 72C160 -19 59 -125 0 -36Z"/>
        <path fill="#b52434" stroke="none" d="M-54 13Q0 51 65 -6Q50 31 0 64Z"/>
        <path stroke="#fff4d6" stroke-width="13" d="M-56 -24Q-52 -43 -36 -42"/>
      </g>
    </g>
  </g>
</svg>`;
    }
    return greeting.content.cloneNode(true);
  }
  function clear(){
    for(const finish of active.values())finish();
  }
  const enabled=()=>root.dataset.skin==='rossi' && !reduced.matches && !document.hidden;
  function greet(event){
    // One native click covers touch, pen and mouse, excluding keyboard and
    // programmatically forwarded clicks (including the second click on a label).
    if(!event.detail || event.button!==0 || !enabled())return;
    const el=document.createElement('span');
    if(!el.attachShadow || !el.animate)return;
    const size=96;
    const x=Math.max(0,Math.min(innerWidth-size,Math.round(event.clientX-size/2)));
    const above=event.clientY>=126;
    const top=above?event.clientY-88:event.clientY+5;
    el.className='rossi-click';
    el.setAttribute('aria-hidden','true');
    Object.assign(el.style,{
      position:'fixed',display:'block',left:x+'px',top:Math.round(top)+'px',
      width:size+'px',height:size+'px',zIndex:'2147483647',pointerEvents:'none',
      userSelect:'none',lineHeight:'0',margin:'0',padding:'0'
    });
    el.attachShadow({mode:'open'}).append(artwork());
    if(active.size>=5)active.values().next().value();
    const modal=event.composedPath().find(node=>node.localName==='dialog' && node.open);
    (modal || document.body).append(el);
    const rise=above?-1:1;
    const travel=el.animate([
      {opacity:0,transform:'translateY(0)',easing:'ease-out'},
      {opacity:1,transform:'translateY('+rise*16+'px)',offset:.1,easing:'ease-out'},
      {opacity:1,transform:'translateY('+rise*26+'px)',offset:.27,easing:'ease-in-out'},
      {opacity:1,transform:'translateY('+rise*19+'px)',offset:.56,easing:'ease-in-out'},
      {opacity:1,transform:'translateY('+rise*21+'px)',offset:.78,easing:'ease-in'},
      {opacity:0,transform:'translateY('+rise*12+'px)'}
    ],{duration:1060,fill:'both'});
    const finish=()=>{
      active.delete(el);
      travel.onfinish=null;
      travel.cancel();
      el.remove();
    };
    active.set(el,finish);
    travel.onfinish=finish;
  }
  // Register on <html> so WebKit synthesizes clicks on plain text and empty
  // backgrounds as well as controls. Native clicks skip scrolling and drags.
  root.addEventListener('click',greet,{capture:true,passive:true});
  // A media change can arrive just after the first tap on returning to motion.
  const clearIfDisabled=()=>{if(!enabled())clear();};
  new MutationObserver(clearIfDisabled).observe(root,{attributes:true,attributeFilter:['data-skin']});
  reduced.addEventListener?.('change',clearIfDisabled);
  document.addEventListener('visibilitychange',clearIfDisabled);
  window.addEventListener('pagehide',clear);
})();
