package io.github.lucasssoh.boussole.server;

import io.github.lucasssoh.boussole.adapters.assistant.AssistantSettingsFile;
import io.github.lucasssoh.boussole.adapters.assistant.OpenAiCompatibleModel;
import io.github.lucasssoh.boussole.adapters.content.FileContentRepository;
import io.github.lucasssoh.boussole.adapters.document.LibreOfficeDocuments;
import io.github.lucasssoh.boussole.adapters.web.HttpWebPages;
import io.github.lucasssoh.boussole.core.reference.OfficeDocuments;
import io.github.lucasssoh.boussole.core.reference.ShowDocument;
import io.github.lucasssoh.boussole.core.reference.PreviewWebPage;
import io.github.lucasssoh.boussole.core.reference.WebPages;
import io.github.lucasssoh.boussole.adapters.progress.SqliteDatabase;
import io.github.lucasssoh.boussole.adapters.progress.SqliteProgressRepository;
import io.github.lucasssoh.boussole.adapters.progress.SqliteReviewRepository;
import io.github.lucasssoh.boussole.adapters.progress.SqliteDeviceRepository;
import io.github.lucasssoh.boussole.adapters.progress.SqliteCapRepository;
import io.github.lucasssoh.boussole.core.learn.cap.CapRepository;
import io.github.lucasssoh.boussole.core.learn.cap.ChangeCapDay;
import io.github.lucasssoh.boussole.core.learn.cap.ChangeCapTrack;
import io.github.lucasssoh.boussole.core.learn.cap.ChangeCapWeek;
import io.github.lucasssoh.boussole.core.learn.cap.ChangeExamImportance;
import io.github.lucasssoh.boussole.core.learn.cap.CloseCapNotice;
import io.github.lucasssoh.boussole.core.learn.cap.ReadCap;
import io.github.lucasssoh.boussole.core.device.AnswerPairingRequest;
import io.github.lucasssoh.boussole.core.device.ClaimPairing;
import io.github.lucasssoh.boussole.core.device.CollectPairing;
import io.github.lucasssoh.boussole.core.device.DeviceRepository;
import io.github.lucasssoh.boussole.core.device.EditDevice;
import io.github.lucasssoh.boussole.core.device.IdentifyDevice;
import io.github.lucasssoh.boussole.core.device.ListDevices;
import io.github.lucasssoh.boussole.core.device.ListPairingRequests;
import io.github.lucasssoh.boussole.core.device.OfferPairing;
import io.github.lucasssoh.boussole.core.device.PairingDesk;
import io.github.lucasssoh.boussole.core.device.PreviewPairing;
import io.github.lucasssoh.boussole.core.device.RemoveDevice;
import io.github.lucasssoh.boussole.core.device.RequestPairing;
import io.github.lucasssoh.boussole.core.learn.ChooseTrackColor;
import io.github.lucasssoh.boussole.core.learn.ContentRepository;
import io.github.lucasssoh.boussole.core.learn.FinishSession;
import io.github.lucasssoh.boussole.core.learn.ForgetAnswer;
import io.github.lucasssoh.boussole.core.learn.ListCourses;
import io.github.lucasssoh.boussole.core.learn.OpenCourse;
import io.github.lucasssoh.boussole.core.learn.OpenSession;
import io.github.lucasssoh.boussole.core.learn.RevealNextHint;
import io.github.lucasssoh.boussole.core.learn.RevealSolution;
import io.github.lucasssoh.boussole.core.learn.SubmitAttempt;
import io.github.lucasssoh.boussole.core.learn.assistant.AskAssistant;
import io.github.lucasssoh.boussole.core.learn.assistant.AssistantSettingsRepository;
import io.github.lucasssoh.boussole.core.learn.assistant.ChangeAssistantSettings;
import io.github.lucasssoh.boussole.core.learn.assistant.LanguageModel;
import io.github.lucasssoh.boussole.core.learn.assistant.ReadAssistant;
import io.github.lucasssoh.boussole.core.learn.progress.ProgressRepository;
import io.github.lucasssoh.boussole.core.learn.reward.ReadAchievements;
import io.github.lucasssoh.boussole.core.learn.reward.ReadStudyStats;
import io.github.lucasssoh.boussole.core.learn.reward.RewardedSubjects;
import io.github.lucasssoh.boussole.core.learn.review.ChooseReviewedTracks;
import io.github.lucasssoh.boussole.core.learn.review.ReadReview;
import io.github.lucasssoh.boussole.core.learn.review.ReviewRepository;
import java.time.Clock;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/** The only place where adapters are plugged into the use cases. */
@Configuration(proxyBeanMethods = false)
class LearningConfiguration {

    @Bean
    ContentRepository contentRepository(ServerSettings settings) {
        return new FileContentRepository(settings::subjectsWithBuiltIn);
    }

    @Bean
    SqliteDatabase database(ServerSettings settings) {
        return SqliteDatabase.open(settings.database());
    }

    @Bean
    ProgressRepository progressRepository(SqliteDatabase database) {
        return new SqliteProgressRepository(database);
    }

    @Bean
    CapRepository capRepository(SqliteDatabase database) {
        return new SqliteCapRepository(database);
    }

    @Bean
    ReadCap readCap(ContentRepository content, ProgressRepository progress, CapRepository cap, RewardedSubjects rewarded, Clock clock) {
        return new ReadCap(content, progress, cap, rewarded, clock);
    }

    @Bean
    ChangeCapTrack changeCapTrack(CapRepository cap) {
        return new ChangeCapTrack(cap);
    }

    @Bean
    ChangeCapWeek changeCapWeek(CapRepository cap) {
        return new ChangeCapWeek(cap);
    }

    @Bean
    ChangeCapDay changeCapDay(CapRepository cap) {
        return new ChangeCapDay(cap);
    }

    @Bean
    ChangeExamImportance changeExamImportance(CapRepository cap) {
        return new ChangeExamImportance(cap);
    }

    @Bean
    CloseCapNotice closeCapNotice(CapRepository cap, Clock clock) {
        return new CloseCapNotice(cap, clock);
    }

    @Bean
    ReviewRepository reviewRepository(SqliteDatabase database) {
        return new SqliteReviewRepository(database);
    }

    @Bean
    ReadReview readReview(ContentRepository content, ProgressRepository progress, ReviewRepository review, RewardedSubjects rewarded, Clock clock) {
        return new ReadReview(content, progress, review, rewarded, clock);
    }

    @Bean
    ChooseReviewedTracks chooseReviewedTracks(ReviewRepository review) {
        return new ChooseReviewedTracks(review);
    }

    @Bean
    ForgetAnswer forgetAnswer(ContentRepository content, ProgressRepository progress, Clock clock) {
        return new ForgetAnswer(content, progress, clock);
    }

    @Bean
    DeviceRepository deviceRepository(SqliteDatabase database) {
        return new SqliteDeviceRepository(database);
    }

    @Bean
    PairingDesk pairingDesk(DeviceRepository devices, Clock clock) {
        return new PairingDesk(devices, clock);
    }

    @Bean
    OfferPairing offerPairing(PairingDesk desk) {
        return new OfferPairing(desk);
    }

    @Bean
    PreviewPairing previewPairing(PairingDesk desk) {
        return new PreviewPairing(desk);
    }

    @Bean
    ClaimPairing claimPairing(PairingDesk desk) {
        return new ClaimPairing(desk);
    }

    @Bean
    RequestPairing requestPairing(PairingDesk desk) {
        return new RequestPairing(desk);
    }

    @Bean
    ListPairingRequests listPairingRequests(PairingDesk desk) {
        return new ListPairingRequests(desk);
    }

    @Bean
    AnswerPairingRequest answerPairingRequest(PairingDesk desk) {
        return new AnswerPairingRequest(desk);
    }

    @Bean
    CollectPairing collectPairing(PairingDesk desk) {
        return new CollectPairing(desk);
    }

    @Bean
    IdentifyDevice identifyDevice(DeviceRepository devices, Clock clock) {
        return new IdentifyDevice(devices, clock);
    }

    @Bean
    ListDevices listDevices(DeviceRepository devices) {
        return new ListDevices(devices);
    }

    @Bean
    RemoveDevice removeDevice(DeviceRepository devices) {
        return new RemoveDevice(devices);
    }

    @Bean
    EditDevice editDevice(DeviceRepository devices) {
        return new EditDevice(devices);
    }

    /** The tracks built into Boussole are there to be read again: they earn no experience. */
    @Bean
    RewardedSubjects rewardedSubjects(ServerSettings settings) {
        return new RewardedSubjects(settings.builtInIds());
    }

    @Bean
    WebPages webPages() {
        return new HttpWebPages();
    }

    @Bean
    PreviewWebPage previewWebPage(WebPages pages) {
        return new PreviewWebPage(pages);
    }

    /** The PDFs of Word and PowerPoint documents, kept beside the progress database. */
    @Bean
    OfficeDocuments officeDocuments(ServerSettings settings) {
        return new LibreOfficeDocuments(settings.database().toAbsolutePath().resolveSibling("pdf"));
    }

    @Bean
    ShowDocument showDocument(OfficeDocuments office) {
        return new ShowDocument(office);
    }

    @Bean
    Clock clock() {
        return Clock.systemDefaultZone();
    }

    @Bean
    ListCourses listCourses(ContentRepository content, ProgressRepository progress) {
        return new ListCourses(content, progress);
    }

    @Bean
    ChooseTrackColor chooseTrackColor(ContentRepository content, ProgressRepository progress) {
        return new ChooseTrackColor(content, progress);
    }

    @Bean
    OpenCourse openCourse(ContentRepository content, ProgressRepository progress) {
        return new OpenCourse(content, progress);
    }

    @Bean
    OpenSession openSession(ContentRepository content, ProgressRepository progress) {
        return new OpenSession(content, progress);
    }

    @Bean
    SubmitAttempt submitAttempt(ContentRepository content, ProgressRepository progress, RewardedSubjects rewarded, Clock clock) {
        return new SubmitAttempt(content, progress, rewarded, clock);
    }

    @Bean
    RevealNextHint revealNextHint(ContentRepository content, ProgressRepository progress, Clock clock) {
        return new RevealNextHint(content, progress, clock);
    }

    @Bean
    RevealSolution revealSolution(ContentRepository content, ProgressRepository progress) {
        return new RevealSolution(content, progress);
    }

    @Bean
    ReadAchievements readAchievements(ContentRepository content, ProgressRepository progress, RewardedSubjects rewarded, Clock clock) {
        return new ReadAchievements(content, progress, rewarded, clock);
    }

    @Bean
    ReadStudyStats readStudyStats(ContentRepository content, ProgressRepository progress, RewardedSubjects rewarded, Clock clock) {
        return new ReadStudyStats(content, progress, rewarded, clock);
    }

    @Bean
    FinishSession finishSession(ContentRepository content, ProgressRepository progress, RewardedSubjects rewarded, Clock clock) {
        return new FinishSession(content, progress, rewarded, clock);
    }

    @Bean
    AssistantSettingsRepository assistantSettings(ServerSettings settings) {
        return settings.assistant();
    }

    /** The model of the Aside, at the address and with the key of the settings as they are at each question. */
    @Bean
    LanguageModel languageModel(ServerSettings settings) {
        AssistantSettingsFile file = settings.assistant();
        return new OpenAiCompatibleModel(file::endpoint);
    }

    @Bean
    ReadAssistant readAssistant(ProgressRepository progress, AssistantSettingsRepository assistant, Clock clock) {
        return new ReadAssistant(progress, assistant, clock);
    }

    @Bean
    ChangeAssistantSettings changeAssistantSettings(ProgressRepository progress, AssistantSettingsRepository assistant, Clock clock) {
        return new ChangeAssistantSettings(progress, assistant, clock);
    }

    @Bean
    AskAssistant askAssistant(ContentRepository content, ProgressRepository progress, AssistantSettingsRepository assistant,
            LanguageModel model, Clock clock) {
        return new AskAssistant(content, progress, assistant, model, clock);
    }
}
